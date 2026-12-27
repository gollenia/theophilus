<?php

namespace App\Http\Controllers\Collection;

use App\Http\Controllers\Controller;
use App\Http\Requests\StoreCollectionPropertyRequest;
use App\Http\Requests\UpdateCollectionPropertyIconRequest;
use App\Http\Requests\UpdateCollectionPropertyRequest;
use App\Models\Collection;
use App\Models\Property;
use App\Models\Workspace;
use App\Services\Catalogs\CatalogRegistry;
use App\Services\FormulaService;
use App\Services\InvalidFormula;
use App\Services\Repeater;
use App\Services\RepeaterFieldRemoval;
use App\Services\UpdatePositions;
use Illuminate\Http\Exceptions\HttpResponseException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use UnexpectedValueException;

class CollectionPropertyController extends Controller
{
    public function update(UpdateCollectionPropertyRequest $request, Workspace $workspace, Collection $collection, Property $property, FormulaService $formulaService): JsonResponse
    {
        abort_unless($collection->workspace_id === $workspace->id && $property->collection_id === $collection->id, 404);
        abort_unless($request->user()->workspaces()->whereKey($workspace->id)->wherePivotIn('role', ['owner', 'editor'])->exists(), 403);
        $data = $request->validated();
        $options = $request->array('options');
        DB::transaction(function () use (&$property, $data, $options, $collection, $formulaService): void {
            // Serialize formula edits and schema changes with formula creation.
            if (isset($data['fields']) || $property->type === 'formula') {
                $collection->newQuery()->whereKey($collection->id)->lockForUpdate()->firstOrFail();
            }
            $property = Property::query()->whereKey($property->id)->lockForUpdate()->firstOrFail();
            if ($property->type === 'formula') {
                $dependencies = $this->validateFormula($formulaService, $data['expression'], $collection);
                $this->saveFormula($property, $data['expression'], $dependencies);
            }
            $attributes = ['name' => $data['name']];
            if ($property->type === 'catalog' && isset($data['catalog_id'])) {
                app(CatalogRegistry::class)->definition($collection->workspace_id, $data['catalog_id']);
                if ($property->configuration['catalog_id'] !== $data['catalog_id'] && ($property->values()->whereNotNull('value_text')->exists() || $this->dependentFormulas($collection, $property)->isNotEmpty())) {
                    throw ValidationException::withMessages(['catalog_id' => __('catalog.inUse')]);
                }
                $attributes['configuration'] = [...$property->configuration, 'catalog_id' => $data['catalog_id']];
            }
            if (isset($data['multiple'])) {
                $multiple = (bool) $data['multiple'];
                $wasMultiple = in_array($property->type, ['select', 'multi_select'], true)
                    ? $property->type === 'multi_select'
                    : ($property->configuration['multiple'] ?? $property->type === 'relation');
                if ($wasMultiple && ! $multiple) {
                    $hasMany = match ($property->type) {
                        'catalog' => $property->values()->where('value_text', 'like', '[%')->exists(),
                        'relation' => DB::table('article_relations')->where('property_id', $property->id)
                            ->groupBy('source_article_id')->havingRaw('count(*) > 1')->exists(),
                        'multi_select' => $property->values()->has('options', '>', 1)->exists(),
                        default => false,
                    };
                    if ($hasMany) {
                        throw ValidationException::withMessages(['multiple' => __('collections.multiple_in_use')]);
                    }
                }
                if (in_array($property->type, ['select', 'multi_select'], true)) {
                    $attributes['type'] = $multiple ? 'multi_select' : 'select';
                } else {
                    $attributes['configuration'] = [...($attributes['configuration'] ?? $property->configuration ?? []), 'multiple' => $multiple];
                }
            }
            if (isset($data['fields']) || isset($data['preview'])) {
                $attributes['configuration'] = Repeater::configuration($data, $property, $collection->workspace_id);
            }
            if (array_key_exists('show_in_calendar', $data)) {
                $attributes['configuration'] = [...($property->configuration ?? []), 'show_in_calendar' => (bool) $data['show_in_calendar']];
            }
            if (array_key_exists('decimal_places', $data) || array_key_exists('unit', $data)) {
                $configuration = $property->configuration ?? [];
                if (array_key_exists('decimal_places', $data)) {
                    $configuration['decimal_places'] = (int) $data['decimal_places'];
                }
                if (array_key_exists('unit', $data)) {
                    $configuration['unit'] = $data['unit'];
                }
                $attributes['configuration'] = $configuration;
            }
            $oldFields = $property->configuration['fields'] ?? [];
            $property->update($attributes);
            if (isset($data['fields']) || (isset($multiple, $wasMultiple) && $multiple !== $wasMultiple)) {
                $collection->load('properties');
                foreach ($this->dependentFormulas($collection, $property)->load('formula') as $dependent) {
                    if ($dependent->formula) {
                        $this->validateFormula($formulaService, $dependent->formula->expression, $collection);
                    }
                }
            }
            if (isset($data['fields'])) {
                $confirmation = RepeaterFieldRemoval::apply($property, $oldFields, $data['removal_version'] ?? null);
                if ($confirmation) {
                    // Roll back the proposed schema as well as any writes until confirmed.
                    throw new HttpResponseException(response()->json([
                        'message' => __('collections.confirm_field_removal'),
                        'removal' => $confirmation,
                    ], 422));
                }
            }
            if (! array_key_exists('options', $data)) {
                return;
            }
            abort_unless(in_array($property->type, ['select', 'multi_select', 'status'], true), 422);
            if ($property->type === 'status' && collect($options)->filter(fn ($option) => (bool) ($option['is_default'] ?? false))->count() > 1) {
                throw ValidationException::withMessages(['options' => __('collections.default_status')]);
            }
            $ids = collect($options)->pluck('id')->filter()->values();
            abort_unless($property->options()->whereIn('id', $ids)->count() === $ids->count(), 422);
            $property->options()->whereNotIn('id', $ids)->delete();
            // Free renamed labels before assigning them to allow swaps under the unique index.
            $labels = $property->options()->pluck('label', 'id');
            foreach ($data['options'] as $option) {
                if (isset($option['id']) && $labels[$option['id']] !== $option['label']) {
                    $property->options()->whereKey($option['id'])->update(['label' => (string) Str::uuid(), 'label_slot' => 0]);
                }
            }
            foreach ($data['options'] as $position => $option) {
                $attributes = ['label' => $option['label'], 'color' => $option['color'] ?? null, 'position' => $position];
                if ($property->type === 'status') {
                    $attributes['status_group'] = $option['status_group'];
                    $attributes['is_default'] = (bool) $option['is_default'];
                }
                if (! empty($option['id'])) {
                    $property->options()->whereKey($option['id'])->update($attributes);
                } else {
                    $property->options()->create(['value' => Str::uuid()->toString(), ...$attributes]);
                }
            }
        });

        return response()->json($property->load(['options', 'formula']));
    }

    public function deletion(Request $request, Workspace $workspace, Collection $collection, Property $property): JsonResponse
    {
        $this->authorizeDeletion($request, $workspace, $collection, $property);

        return response()->json(['formulas' => $this->dependentFormulas($collection, $property)]);
    }

    public function destroy(Request $request, Workspace $workspace, Collection $collection, Property $property): JsonResponse
    {
        $this->authorizeDeletion($request, $workspace, $collection, $property);
        $request->validate(['formula_ids' => ['present', 'array'], 'formula_ids.*' => ['required', 'integer', 'distinct']]);
        $formulaIds = $request->array('formula_ids');
        DB::transaction(function () use ($collection, $property, $formulaIds): void {
            $property = $collection->properties()->lockForUpdate()->findOrFail($property->id);
            $currentIds = $this->dependentFormulas($collection, $property)->pluck('id')->sort()->values()->all();
            $confirmedIds = collect($formulaIds)->map(fn ($id) => (int) $id)->sort()->values()->all();
            abort_unless($currentIds === $confirmedIds, 409, __('collections.dependencies'));
            foreach ($collection->views()->lockForUpdate()->get() as $view) {
                $definition = $view->query_definition ?? [];
                if (isset($definition['sorts'])) {
                    if (! is_array($definition['sorts'])) {
                        throw new UnexpectedValueException('Invalid collection view sorts.');
                    }
                    $definition['sorts'] = collect($definition['sorts'])->reject(fn ($sort) => (int) ($sort['property_id'] ?? 0) === $property->id)->values()->all();
                    $view->update(['query_definition' => $definition]);
                }
            }
            $property->delete();
        });

        return response()->json(['ok' => true]);
    }

    private function authorizeDeletion(Request $request, Workspace $workspace, Collection $collection, Property $property): void
    {
        abort_unless($collection->workspace_id === $workspace->id && $property->collection_id === $collection->id, 404);
        abort_unless($request->user()->workspaces()->whereKey($workspace->id)->wherePivotIn('role', ['owner', 'editor'])->exists(), 403);
    }

    /** @return \Illuminate\Database\Eloquent\Collection<int, Property> */
    private function dependentFormulas(Collection $collection, Property $property): \Illuminate\Database\Eloquent\Collection
    {
        return $collection->properties()->where('type', 'formula')
            ->whereHas('dependencies', fn ($query) => $query->where('depends_on_property_id', $property->id)->where('dependency_kind', 'formula'))
            ->orderBy('name')->get(['id', 'name']);
    }

    public function storeOption(Request $request, Workspace $workspace, Collection $collection, Property $property): JsonResponse
    {
        abort_unless($collection->workspace_id === $workspace->id && $property->collection_id === $collection->id, 404);
        abort_unless($request->user()->workspaces()->whereKey($workspace->id)->wherePivotIn('role', ['owner', 'editor'])->exists(), 403);
        abort_unless($property->type === 'multi_select', 422);

        return DB::transaction(function () use ($request, $property) {
            $property = Property::query()->whereKey($property->id)->lockForUpdate()->firstOrFail();
            $data = $request->validate(['label' => ['required', 'string', 'max:255', Rule::unique('property_options', 'label')->where('property_id', $property->id)]]);
            $option = $property->options()->create(['label' => $data['label'], 'value' => Str::uuid()->toString(), 'position' => ($property->options()->max('position') ?? -1) + 1]);

            return response()->json($option, 201);
        });
    }

    public function updateIcon(UpdateCollectionPropertyIconRequest $request, Workspace $workspace, Collection $collection, Property $property): JsonResponse
    {
        abort_unless($collection->workspace_id === $workspace->id && $property->collection_id === $collection->id, 404);
        abort_unless($request->user()->workspaces()->whereKey($workspace->id)->wherePivotIn('role', ['owner', 'editor'])->exists(), 403);

        return DB::transaction(function () use ($property, $request) {
            $property = Property::query()->whereKey($property->id)->lockForUpdate()->firstOrFail();
            $property->update([
                'configuration' => [
                    ...($property->configuration ?? []),
                    'icon_type' => $request->string('icon_type')->toString(),
                    'icon' => $request->string('icon')->toString(),
                ],
            ]);

            return response()->json($property);
        });
    }

    public function store(StoreCollectionPropertyRequest $request, Workspace $workspace, Collection $collection, FormulaService $formulaService): RedirectResponse
    {
        abort_unless($collection->workspace_id === $workspace->id, 404);
        abort_unless($request->user()->workspaces()->whereKey($workspace->id)->wherePivotIn('role', ['owner', 'editor'])->exists(), 403);
        DB::transaction(function () use ($collection, $request, $formulaService): void {
            $collection->newQuery()->whereKey($collection->id)->lockForUpdate()->firstOrFail();
            $dependencies = $request->input('type') === 'formula' ? $this->validateFormula($formulaService, $request->string('expression')->toString(), $collection) : [];
            $relativeTo = $request->validated('insert_relative_to');
            $properties = $collection->properties()->orderBy('position')->orderBy('id')->get();
            if ($request->input('type') === 'tags' && $properties->contains('type', 'tags')) {
                throw ValidationException::withMessages(['type' => __('collections.tags_column')]);
            }
            $side = $request->validated('insert_side');
            if ($relativeTo !== null) {
                if (((int) $relativeTo === 0 && $side === 'left') || ((int) $relativeTo !== 0 && ! $properties->contains('id', (int) $relativeTo))) {
                    throw ValidationException::withMessages(['insert_relative_to' => __('collections.position')]);
                }
            }
            $property = $collection->properties()->create([
                'name' => $request->string('name')->toString(),
                'key' => Str::slug($request->string('name')->toString()).'-'.Str::lower(Str::random(6)),
                'type' => $request->input('type') === 'select' && $request->boolean('multiple') ? 'multi_select' : $request->string('type')->toString(),
                'configuration' => match ($request->input('type')) {
                    'relation' => ['multiple' => $request->boolean('multiple', true)],
                    'catalog' => ['multiple' => $request->boolean('multiple'), 'catalog_id' => app(CatalogRegistry::class)->definition($collection->workspace_id, $request->validated('catalog_id'))['code']],
                    'repeater' => Repeater::configuration($request->validated(), null, $collection->workspace_id),
                    'date' => $request->boolean('show_in_calendar') ? ['show_in_calendar' => true] : null,
                    'number' => ['decimal_places' => $request->integer('decimal_places', 0), 'unit' => $request->input('unit')],
                    'formula' => $request->filled('unit') ? ['unit' => $request->input('unit')] : null,
                    default => null,
                },
                'position' => $properties->count(),
            ]);

            if ($relativeTo !== null) {
                $index = (int) $relativeTo === 0 ? 0 : $properties->search(fn (Property $item) => $item->id === (int) $relativeTo) + ($side === 'right' ? 1 : 0);
                $properties->splice($index, 0, [$property]);
                $positions = [];
                foreach ($properties as $position => $item) {
                    if ($item->position !== $position) {
                        $positions[$item->id] = $position;
                    }
                }
                UpdatePositions::apply(DB::table('properties')->where('collection_id', $collection->id), $positions);
            }

            if ($property->type === 'formula') {
                $this->saveFormula($property, $request->string('expression')->toString(), $dependencies);
            }

            if ($property->type === 'status') {
                foreach ([[__('collections.todo'), 'todo', null, true], [__('collections.progress'), 'in_progress', 'blue', false], [__('collections.done'), 'done', 'green', false]] as $position => [$label, $group, $color, $isDefault]) {
                    $property->options()->create(['value' => Str::uuid()->toString(), 'label' => $label, 'color' => $color, 'position' => $position, 'status_group' => $group, 'is_default' => $isDefault]);
                }
            }
            foreach ($property->type === 'status' ? [] : $request->input('options', []) as $position => $label) {
                $property->options()->create(['value' => Str::slug($label), 'label' => $label, 'color' => $request->input('option_colors.'.$position), 'position' => $position]);
            }

            $views = $collection->views()->where('presentation_type', 'table')
                ->lockForUpdate()->with(['columns' => fn ($columns) => $columns->orderBy('position')->orderBy('id')])->get();
            $positions = [];
            $newColumns = [];
            foreach ($views as $view) {
                $columns = $view->columns;
                $index = $columns->count();
                if ($relativeTo !== null) {
                    $anchor = $columns->search(fn ($item) => $item->property_id === (int) $relativeTo);
                    $index = (int) $relativeTo === 0 ? 0 : ($anchor === false ? $columns->count() : $anchor + ($side === 'right' ? 1 : 0));
                    foreach ($columns as $position => $item) {
                        $next = $position >= $index ? $position + 1 : $position;
                        if ($item->position !== $next) {
                            $positions[$item->id] = $next;
                        }
                    }
                }
                $newColumns[] = ['view_id' => $view->id, 'property_id' => $property->id, 'position' => $index, 'created_at' => now(), 'updated_at' => now()];
            }
            UpdatePositions::apply(DB::table('view_columns')->whereIn('view_id', $views->modelKeys()), $positions);
            DB::table('view_columns')->insert($newColumns);
        });

        return back();
    }

    /** @return list<int> */
    private function validateFormula(FormulaService $service, string $expression, Collection $collection): array
    {
        try {
            return $service->validate($expression, $collection);
        } catch (InvalidFormula $exception) {
            $detail = __('collections.'.$exception->reason->value);
            throw ValidationException::withMessages(['expression' => __('collections.invalid_formula', ['detail' => $detail])]);
        }
    }

    /** @param list<int> $dependencies */
    private function saveFormula(Property $property, string $expression, array $dependencies): void
    {
        $formula = $property->formula()->firstOrNew();
        $formula->forceFill(['expression' => $expression, 'result_type' => 'auto', 'expression_version' => 1]);
        $formula->save();
        $property->dependencies()->where('dependency_kind', 'formula')->delete();
        foreach ($dependencies as $id) {
            $property->dependencies()->forceCreate(['depends_on_property_id' => $id, 'dependency_kind' => 'formula']);
        }
    }
}

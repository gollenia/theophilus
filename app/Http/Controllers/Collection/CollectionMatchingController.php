<?php

namespace App\Http\Controllers\Collection;

use App\Http\Controllers\Controller;
use App\Models\ArticleRelation;
use App\Models\Collection;
use App\Models\Tag;
use App\Models\TagLink;
use App\Models\Workspace;
use App\Services\Catalogs\CatalogRegistry;
use App\Services\FormulaService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

final class CollectionMatchingController extends Controller
{
    private function authorizeWorkspace(Request $request, Workspace $workspace, Collection $collection): void
    {
        abort_unless($collection->workspace_id === $workspace->id, 404);
        $membership = $request->user()->workspaces()->whereKey($workspace->id);
        if (! $request->isMethod('get')) {
            $membership->wherePivotIn('role', ['owner', 'editor']);
        }
        abort_unless($membership->exists(), 403);
    }

    public function update(Request $request, Workspace $workspace, Collection $collection, CatalogRegistry $catalogs): JsonResponse
    {
        $this->authorizeWorkspace($request, $workspace, $collection);
        $data = $request->validate([
            'catalog' => 'required|string|max:255',
            'fields' => 'required|array|list|min:1',
            'fields.*' => 'array:property_id,field',
            'fields.*.property_id' => 'required|integer:strict',
            'fields.*.field' => 'sometimes|required|string',
            'source' => 'present|nullable|integer:strict',
            'stock' => 'present|array|list',
            'stock.*' => 'array:property_id,field',
            'stock.*.property_id' => 'required|integer:strict',
            'stock.*.field' => 'sometimes|required|string',
            'filters' => 'required|array:rules,combinator',
            'filters.combinator' => 'required|in:and,or',
            'filters.rules' => 'present|array|list',
            'filters.rules.*' => 'array:property_id,field,operator,value,id,type',
            'filters.rules.*.property_id' => 'required|integer:strict',
            'filters.rules.*.field' => 'sometimes|required|string',
            'filters.rules.*.operator' => 'required|string',
            'filters.rules.*.value' => 'present|nullable|string|max:2048',
            'filters.rules.*.id' => 'sometimes|string|max:100',
            'filters.rules.*.type' => 'sometimes|string',
        ]);
        $catalogs->definition($workspace->id, $data['catalog']);
        $collection->load('properties');
        DB::transaction(function () use ($workspace, $collection, $data) {
            $view = $collection->views()->where('presentation_type', 'matching')->whereNull('archived_at')->lockForUpdate()->firstOrFail();
            $this->checkFields($collection, $data['fields'], $data['catalog']);
            if ($data['source'] !== null) {
                $source = $this->source($workspace, $collection, $data['source']);
                $this->checkFields($source, $data['stock'], $data['catalog']);
                foreach ($data['filters']['rules'] as &$rule) {
                    $rule['value'] ??= '';
                    $rule['type'] = $this->checkRule($source, $rule);
                }
                unset($rule);
            } else {
                abort_if($data['stock'] || $data['filters']['rules'], 422, __('collections.matching_invalid'));
            }
            $view->update(['settings' => [...($view->settings ?? []), 'matching' => $data]]);
        });

        return response()->json(['ok' => true]);
    }

    private function source(Workspace $workspace, Collection $collection, int $id): Collection
    {
        $source = $workspace->collections()->whereNull('archived_at')->whereKeyNot($collection->id)
            ->with('properties.options')->findOrFail($id);
        if ($source->properties->contains('type', 'person')) {
            $people = $workspace->members()->orderBy('name')->get(['users.id', 'users.name']);
            $source->properties->where('type', 'person')->each(fn ($p) => $p->setAttribute('people', $people));
        }

        return $source;
    }

    /**
     * @param  array<array-key, mixed>|null  $config
     * @return array<array-key, mixed>|null
     */
    private function nestedField(?array $config, string $key): ?array
    {
        foreach ($config['fields'] ?? [] as $field) {
            if (($field['key'] ?? null) === $key) {
                return $field;
            }
        }

        return null;
    }

    /** @param list<array{property_id:int,field?:string}> $fields */
    private function checkFields(Collection $collection, array $fields, string $catalog): void
    {
        abort_unless($fields !== [], 422, __('collections.matching_invalid'));
        foreach ($fields as $field) {
            $property = $collection->properties->find($field['property_id']);
            $config = $property?->configuration;
            $type = $property?->type;
            if (isset($field['field'])) {
                $config = $type === 'repeater' ? $this->nestedField($config, $field['field']) : null;
                $type = $config['type'] ?? null;
            }
            abort_unless($type === 'catalog' && ($config['catalog_id'] ?? null) === $catalog, 422, __('collections.matching_invalid'));
        }
    }

    /** @param array{property_id:int,field?:string,type?:string,operator:string,value:string} $rule */
    private function checkRule(Collection $source, array $rule): string
    {
        $property = $source->properties->find($rule['property_id']);
        $type = $rule['property_id'] === 0 ? 'text' : $property?->type;
        $nested = null;
        if (isset($rule['field'])) {
            $nested = $type === 'repeater' ? $this->nestedField($property->configuration, $rule['field']) : null;
            $type = $nested['type'] ?? null;
        }
        abort_unless($type && ($rule['type'] ?? $type) === $type, 422, __('collections.matching_invalid'));
        $operator = $rule['operator'];
        if (in_array($operator, ['empty', 'not_empty'], true)) {
            return $type;
        }
        $value = $rule['value'];
        if (in_array($operator, ['any_of', 'none_of', 'all_of'], true)) {
            $multiple = in_array($type, ['multi_select', 'tags'], true)
                || ($type === 'catalog' && ! $nested && ($property?->configuration['multiple'] ?? false));
            abort_unless($multiple || ($operator !== 'all_of' && in_array($type, ['catalog', 'relation'], true)), 422, __('collections.matching_invalid'));
            $ids = str_starts_with($value, '[') ? json_decode($value) : [$value];
            abort_unless(is_array($ids) && $ids !== [], 422, __('collections.matching_invalid'));
            $options = $type === 'multi_select' ? $property?->options->modelKeys() : null;
            foreach ($ids as $id) {
                abort_unless(is_string($id) && trim($id) !== '' && ($type === 'catalog' || ctype_digit($id))
                    && ($options === null || in_array((int) $id, $options, true)), 422, __('collections.matching_invalid'));
            }

            return $type;
        }
        $allowed = match ($type) {
            'text','catalog','email','url','location','bible_reference','relation','historical_date' => ['contains', 'not_contains', 'is', 'is_not'],
            'number','date','rating','duration','created_time','last_edited_time','word_count','reading_time' => ['is', 'is_not', 'gt', 'gte', 'lt', 'lte'],
            'formula' => ['contains', 'not_contains', 'is', 'is_not', 'gt', 'gte', 'lt', 'lte'],
            'select','status','multi_select','boolean','person' => ['is', 'is_not'],
            default => [],
        };
        $valid = match ($type) {
            'select','status','multi_select' => $nested ? in_array($value, $nested['options'] ?? [], true) : $property->options->contains(fn ($option) => (string) $option->id === $value),
            'person' => $property->getAttribute('people')->contains(fn ($person) => (string) $person->id === $value),
            'boolean' => in_array($value, ['true', 'false'], true),
            'number','rating','duration','word_count','reading_time' => is_numeric($value),
            default => true,
        };
        abort_unless(trim($value) !== '' && $valid && in_array($operator, $allowed, true), 422, __('collections.matching_invalid'));

        return $type;
    }

    public function show(Request $request, Workspace $workspace, Collection $collection, CatalogRegistry $catalogs, FormulaService $formulas): JsonResponse
    {
        $this->authorizeWorkspace($request, $workspace, $collection);
        $view = $collection->views()->where('presentation_type', 'matching')->whereNull('archived_at')->firstOrFail();
        if ($request->has('source')) {
            $source = $this->source($workspace, $collection, $request->integer('source'));

            $relations = $source->properties->where('type', 'relation');
            if ($relations->isNotEmpty()) {
                $targets = ArticleRelation::query()->whereIn('property_id', $relations->modelKeys())
                    ->whereIn('source_article_id', $source->articles()->select('id'))
                    ->with('targetArticle:id,title')->distinct()->get(['property_id', 'target_article_id'])->groupBy('property_id');
                foreach ($relations as $property) {
                    $property->setAttribute('filter_targets', $targets->get($property->id, collect())->pluck('targetArticle')->filter()->values());
                }
            }

            return response()->json(['properties' => $source->properties, 'catalogs' => $catalogs->forEntries($workspace, $source->properties, [])]);
        }

        $data = $view->settings['matching'] ?? null;
        abort_unless(isset($data['source']), 422);
        $catalogs->definition($workspace->id, $data['catalog']);
        $source = $this->source($workspace, $collection, $data['source']);
        $this->checkFields($source, $data['stock'], $data['catalog']);
        $rules = $data['filters']['rules'];
        foreach ($rules as $rule) {
            $this->checkRule($source, $rule);
        }
        $ids = array_unique(array_column([...$data['stock'], ...$rules], 'property_id'));
        $properties = $source->properties->whereIn('id', $ids)->values();
        $types = $properties->pluck('type');
        $formula = $types->contains('formula');
        $query = $source->articles()->with(['propertyValues' => fn ($q) => $q->when(! $formula && ! $types->contains('last_edited_time'), fn ($q) => $q->whereIn('property_id', $ids))->with('options')]);
        if ($types->contains('relation') || $formula) {
            $query->with('outgoingRelations.targetArticle:id,title');
        }
        if ($types->intersect(['last_edited_time', 'word_count', 'reading_time'])->isNotEmpty()) {
            $query->with($types->intersect(['word_count', 'reading_time'])->isNotEmpty() ? 'document:id,article_id,content,updated_at' : 'document:id,article_id,updated_at');
        }
        $entries = $query->get();
        // Source filters are shared. Never include a user's personal tags.
        $tags = $types->contains('tags') ? TagLink::query()->whereIn('article_id', $entries->modelKeys())
            ->where('kind', 'article')->where('orphan', false)
            ->whereIn('tag_id', Tag::query()->select('id')->whereNull('user_id')
                ->where(fn ($q) => $q->whereNull('workspace_id')->orWhere('workspace_id', $workspace->id)))
            ->get(['article_id', 'tag_id'])->groupBy('article_id') : collect();
        if ($formula) {
            $source->load('properties.formula');
            $formulas->populateResults($source, $entries);
        }

        return response()->json([
            'matching' => $data,
            'properties' => $properties,
            'catalogs' => $catalogs->forEntries($workspace, $properties->whereIn('id', array_column($rules, 'property_id')), $entries),
            'entries' => $entries->map(fn ($entry) => [
                ...$entry->only(['id', 'title', 'created_at']),
                'updated_at' => $types->contains('last_edited_time') ? max($entry->updated_at, $entry->propertyValues->max('updated_at')) : $entry->updated_at,
                'document' => $entry->relationLoaded('document') ? $entry->document : null,
                'formula_results' => array_intersect_key($entry->formula_results ?? [], array_flip($ids)),
                'tag_ids' => $tags->get($entry->id)?->pluck('tag_id') ?? [],
                'outgoing_relations' => $entry->relationLoaded('outgoingRelations') ? $entry->outgoingRelations->whereIn('property_id', $ids)->values() : [],
                'property_values' => $entry->propertyValues->whereIn('property_id', $ids)->values(),
            ]),
        ]);
    }
}

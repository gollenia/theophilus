<?php

namespace App\Http\Controllers\Collection;

use App\Http\Controllers\Controller;
use App\Models\Collection;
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

    private function checkFields(Collection $collection, array $fields, string $catalog): void
    {
        abort_unless($fields, 422, __('collections.matching_invalid'));
        foreach ($fields as $field) {
            $property = $collection->properties->find($field['property_id']);
            $config = $property?->configuration;
            $type = $property?->type;
            if (isset($field['field'])) {
                $config = $type === 'repeater' ? collect($config['fields'] ?? [])->firstWhere('key', '===', $field['field']) : null;
                $type = $config['type'] ?? null;
            }
            abort_unless($type === 'catalog' && ($config['catalog_id'] ?? null) === $catalog, 422, __('collections.matching_invalid'));
        }
    }

    private function checkRule(Collection $source, array $rule): string
    {
        $property = $source->properties->find($rule['property_id']);
        $type = $rule['property_id'] === 0 ? 'text' : $property?->type;
        $nested = null;
        if (isset($rule['field'])) {
            $nested = $type === 'repeater' ? collect($property->configuration['fields'] ?? [])->firstWhere('key', '===', $rule['field']) : null;
            $type = $nested['type'] ?? null;
        }
        abort_unless($type && ($rule['type'] ?? $type) === $type, 422, __('collections.matching_invalid'));
        $operator = $rule['operator'];
        if (in_array($operator, ['empty', 'not_empty'], true)) {
            return $type;
        }
        $value = $rule['value'];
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

            return response()->json(['properties' => $source->properties]);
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
        if ($formula) {
            $source->load('properties.formula');
            $formulas->populateResults($source, $entries);
        }

        return response()->json([
            'matching' => $data,
            'properties' => $properties,
            'catalogs' => $catalogs->page($workspace->id, $properties->whereIn('id', array_column($rules, 'property_id'))),
            'entries' => $entries->map(fn ($entry) => [
                ...$entry->only(['id', 'title', 'created_at']),
                'updated_at' => $types->contains('last_edited_time') ? max($entry->updated_at, $entry->propertyValues->max('updated_at')) : $entry->updated_at,
                'document' => $entry->relationLoaded('document') ? $entry->document : null,
                'formula_results' => array_intersect_key($entry->formula_results ?? [], array_flip($ids)),
                'outgoing_relations' => $entry->relationLoaded('outgoingRelations') ? $entry->outgoingRelations->whereIn('property_id', $ids)->values() : [],
                'property_values' => $entry->propertyValues->whereIn('property_id', $ids)->values(),
            ]),
        ]);
    }
}

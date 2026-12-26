<?php

namespace App\Http\Controllers\Collection;

use App\Http\Controllers\Controller;
use App\Http\Requests\UpdateCollectionCellRequest;
use App\Models\Article;
use App\Models\Collection;
use App\Models\Property;
use App\Models\PropertyValue;
use App\Models\Workspace;
use App\Services\Catalogs\CatalogRegistry;
use App\Services\Repeater;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\DB;

class CollectionCellController extends Controller
{
    public function update(UpdateCollectionCellRequest $request, Workspace $workspace, Collection $collection, Article $article, Property $property): JsonResponse
    {
        abort_unless($collection->workspace_id === $workspace->id && $article->collection_id === $collection->id && $property->collection_id === $collection->id, 404);
        abort_unless($request->user()->workspaces()->whereKey($workspace->id)->wherePivotIn('role', ['owner', 'editor'])->exists(), 403);
        abort_if(in_array($property->type, ['tags', 'formula', 'created_time', 'last_edited_time', 'word_count', 'reading_time'], true), 422, __('collections.read_only'));

        return DB::transaction(function () use ($request, $workspace, $article, $property): JsonResponse {
            Article::query()->whereKey($article->id)->lockForUpdate()->firstOrFail();
            if (in_array($property->type, ['repeater', 'catalog', 'select', 'multi_select', 'relation'], true)) {
                $current = Property::query()->whereKey($property->id)->sharedLock()->firstOrFail();
                abort_if($current->type !== $property->type || ($current->configuration['multiple'] ?? null) !== ($property->configuration['multiple'] ?? null), 409, __('collections.reload'));
                $property = $current;
            }
            if (in_array($property->type, ['repeater', 'catalog'], true)) {
                $bindings = $property->type === 'catalog'
                    ? ['value' => $property->configuration['catalog_id']]
                    : array_column(array_filter($property->configuration['fields'], fn ($field) => $field['type'] === 'catalog'), 'catalog_id', 'key');
                $expected = $request->array('catalog_ids');
                ksort($bindings);
                ksort($expected);
                abort_unless($bindings === $expected, 409, __('collections.reload'));
            }
            $value = PropertyValue::query()->firstOrNew(['article_id' => $article->id, 'property_id' => $property->id]);
            if ((int) ($value->revision ?? 0) !== $request->integer('revision')) {
                return response()->json(['message' => __('collections.reload')], 409);
            }
            if ($request->boolean('only_if_empty') && $value->exists && (
                $value->value_text !== null || $value->value_number !== null || $value->value_date !== null
                || $value->value_boolean !== null || $value->value_user_id !== null || $value->options()->exists()
            )) {
                return response()->json(['message' => __('collections.filled')], 409);
            }
            $value->article_id = $article->id;
            $value->property_id = $property->id;
            $value->revision = $request->integer('revision') + 1;
            $value->save();

            return $this->storeValue($request, $workspace, $article, $property, $value);
        });
    }

    private function storeValue(UpdateCollectionCellRequest $request, Workspace $workspace, Article $article, Property $property, PropertyValue $value): JsonResponse
    {
        if ($property->type === 'relation') {
            $articleIds = $request->input('article_ids', []);
            abort_if(! ($property->configuration['multiple'] ?? true) && count($articleIds) > 1, 422, __('collections.multiple_in_use'));
            abort_unless(Article::query()->where('workspace_id', $workspace->id)->whereIn('id', $articleIds)->count() === count($articleIds), 422);
            DB::transaction(function () use ($article, $property, $articleIds): void {
                $article->outgoingRelations()->where('property_id', $property->id)->delete();
                foreach ($articleIds as $position => $targetId) {
                    $article->outgoingRelations()->forceCreate(['target_article_id' => $targetId, 'property_id' => $property->id, 'position' => $position]);
                }
            });

            return response()->json(['ok' => true]);
        }
        abort_if(($property->type === 'select' && $request->array('option_ids') !== []) || ($property->type === 'multi_select' && $request->filled('option_id')), 409, __('collections.reload'));
        $optionIds = $request->input('option_ids', []);
        if ($property->type === 'multi_select') {
            abort_unless($property->options()->whereIn('id', $optionIds)->count() === count($optionIds), 422);
        }
        $value->article_id = $article->id;
        $value->property_id = $property->id;
        $encoded = null;
        if ($property->type === 'catalog') {
            $ids = (array) $request->input('value');
            $old = CatalogRegistry::selection($value->value_text);
            $registry = app(CatalogRegistry::class);
            foreach ($ids as $id) {
                $registry->check($workspace->id, $property->configuration['catalog_id'], $id, in_array($id, $old, true) ? $id : null);
            }
            $encoded = count($ids) > 1 ? json_encode($ids, JSON_THROW_ON_ERROR) : ($ids[0] ?? null);
        }
        if ($property->type === 'repeater') {
            $encoded = Repeater::encode($request->input('value'), $property->configuration['fields']);
            app(CatalogRegistry::class)->preload($workspace->id, [$property]);
            $old = json_decode($value->value_text ?? '[]', true);
            foreach ($property->configuration['fields'] as $field) {
                if ($field['type'] !== 'catalog') {
                    continue;
                }
                $available = array_count_values(array_filter(array_column($old, $field['key']), 'is_string'));
                foreach (array_column($request->array('value'), $field['key']) as $id) {
                    if ($id === null) {
                        continue;
                    }
                    if (($available[$id] ?? 0) > 0) {
                        $available[$id]--;

                        continue;
                    }
                    app(CatalogRegistry::class)->check($workspace->id, $field['catalog_id'], $id);
                }
            }
        }
        $value->latitude = null;
        $value->longitude = null;
        $value->value_text = null;
        $value->value_number = null;
        $value->value_date = null;
        $value->value_boolean = null;
        $value->value_user_id = null;
        if ($property->type === 'person' && $request->input('value') !== null) {
            $personId = $request->integer('value');
            abort_unless($personId > 0 && $workspace->members()->whereKey($personId)->exists(), 422);
            $value->value_user_id = $personId;
        }
        match ($property->type) {
            'repeater', 'catalog' => $value->value_text = $encoded,
            'number', 'rating', 'duration' => $value->value_number = $request->input('value'),
            'date' => $value->value_date = $request->input('value'),
            'boolean' => $value->value_boolean = $request->boolean('value'),
            'multi_select', 'location', 'person' => null,
            'select', 'status' => $this->storeSelectedOption($request, $property, $value),
            default => $value->value_text = $request->input('value'),
        };
        if ($property->type === 'location' && $request->input('location') !== null) {
            $value->value_text = $request->input('location.label');
            $value->latitude = $request->input('location.latitude');
            $value->longitude = $request->input('location.longitude');
        }
        if ($property->type === 'historical_date' && $request->input('value') !== null) {
            $date = json_decode($request->input('value'), true);
            $value->value_number = $date['era'] === 'bce' ? 1 - (int) $date['year'] : (int) $date['year'];
        }
        if ($property->type === 'repeater' && $value->value_text !== null) {
            // Sort by row count without database-specific JSON queries.
            $value->value_number = count($request->array('value'));
        }
        $value->save();
        if (in_array($property->type, ['select', 'status'], true)) {
            $value->options()->sync($request->input('option_id') ? [$request->integer('option_id')] : []);
        }

        if ($property->type === 'multi_select') {
            $value->options()->sync($optionIds);
        }

        return response()->json($value->load(['options', 'person:id,name']));
    }

    private function storeSelectedOption(UpdateCollectionCellRequest $request, Property $property, PropertyValue $value): void
    {
        $optionId = $request->integer('option_id');
        abort_if($optionId !== 0 && ! $property->options()->whereKey($optionId)->exists(), 422);
    }
}

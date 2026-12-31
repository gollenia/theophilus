<?php

namespace App\Services;

use App\Models\Collection;
use App\Services\Catalogs\CatalogRegistry;

class CollectionChartData
{
    public function __construct(private FormulaService $formulaService) {}

    /** @return array{properties: mixed, entries: mixed} */
    public function forCollection(Collection $collection, bool $calculate = true): array
    {
        $collection->loadMissing(['properties.options', 'properties.formula', 'articles.propertyValues.options', 'articles.propertyValues.person:id,name', 'articles.outgoingRelations.targetArticle']);
        $registry = app(CatalogRegistry::class);
        $registry->preload($collection->workspace_id, $collection->properties);
        if ($calculate) {
            $this->formulaService->populateResults($collection, $collection->articles);
        }

        // Chart payloads are read-only. Resolve only referenced rows, leaving the stored JSON untouched.
        $properties = $collection->properties->keyBy('id');
        if (! $properties->contains(fn ($p) => $p->type === 'catalog' || ($p->type === 'repeater' && array_column($p->configuration['fields'], 'catalog_id')))) {
            return ['properties' => $collection->properties, 'entries' => $collection->articles];
        }
        $entries = $collection->articles->map(function ($article) use ($properties, $registry, $collection) {
            $copy = clone $article;
            $values = $article->propertyValues->map(function ($value) use ($properties, $registry, $collection) {
                $property = $properties->get($value->property_id);
                if (! $property || $value->value_text === null) {
                    return $value;
                }
                if ($property->type === 'catalog') {
                    $result = clone $value;
                    $result->value_text = $registry->names($collection->workspace_id, $property->configuration['catalog_id'], $value->value_text);

                    return $result;
                }
                if ($property->type !== 'repeater') {
                    return $value;
                }
                $fields = $property->configuration['fields'];
                $refs = array_filter($fields, fn ($field) => $field['type'] === 'catalog');
                if (! $refs) {
                    return $value;
                }
                $rows = $registry->rows($collection->workspace_id, $fields, json_decode($value->value_text, true));
                foreach ($refs as $field) {
                    $items = $registry->items($collection->workspace_id, $field['catalog_id']);
                    foreach ($rows as &$row) {
                        $key = $field['key'];
                        if (isset($row[$key])) {
                            $row[$key] = $items[$row[$key]]['name'] ?? null;
                        }
                    }
                    unset($row);
                }
                $result = clone $value;
                $result->value_text = json_encode($rows, JSON_THROW_ON_ERROR);

                return $result;
            });

            return $copy->setRelation('propertyValues', $values);
        });

        return ['properties' => $collection->properties, 'entries' => $entries];
    }
}

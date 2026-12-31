<?php

namespace App\Actions;

use App\Models\Collection;
use App\Services\CollectionChartData;
use App\Services\FormulaService;
use Illuminate\Database\Eloquent\Collection as Models;
use InvalidArgumentException;

class DashboardTables
{
    public function __construct(private CollectionChartData $charts, private FormulaService $formulas) {}

    /** @param array<int,array<string,mixed>> $widgets
     * @return array<int,array<int,int>|null>
     */
    public function fields(array $widgets): array
    {
        $fields = [];
        foreach ($widgets as $widget) {
            $id = $widget['collection_id'] ?? null;
            $type = $widget['type'];
            if (! $id || ! in_array($type, ['collection_table', 'map', 'metric', 'chart', 'countdown'], true)
                || ($type === 'countdown' && ($widget['countdown']['source'] ?? null) !== 'collection')) {
                continue;
            }

            // null means every widget for this source only needs an unfiltered count.
            if ($type === 'metric' && ($widget['metric']['aggregation'] ?? null) === 'count' && empty($widget['metric']['filters'])) {
                $fields[$id] ??= null;

                continue;
            }
            $fields[$id] ??= [];
            $settings = $type === 'collection_table' ? ($widget['property_ids'] ?? []) : ($widget[$type] ?? []);
            array_walk_recursive($settings, function ($value, $key) use ($type, $id, &$fields) {
                if (($type === 'collection_table' || in_array($key, ['property_id', 'range_property_id', 'field'], true)) && (int) $value > 0) {
                    $fields[$id][(int) $value] = (int) $value;
                }
            });
        }

        return $fields;
    }

    /**
     * @param  Models<int,Collection>  $collections
     * @param  array<int,array<int,int>|null>  $fields
     * @return array<int,mixed>
     */
    public function load(Models $collections, array $fields, bool $preview = false): array
    {
        $tables = [];
        [$counts, $collections] = $collections->partition(fn ($source) => $fields[$source->id] === null);
        $counts->loadCount('articles');
        foreach ($counts as $source) {
            $tables[$source->id] = ['count' => (int) $source->getAttribute('articles_count'), 'entries' => [], 'properties' => []];
        }
        if ($collections->isEmpty()) {
            return $tables;
        }

        $collections->load(['properties.options', 'properties.formula']);
        $inputs = [];
        $visible = [];
        foreach ($collections as $collection) {
            $visible[$collection->id] = $collection->properties->whereIn('id', $fields[$collection->id] ?? [])->values();
            foreach ($visible[$collection->id] as $property) {
                $inputs[] = $property->id;
                if ($property->type === 'formula' && $property->formula) {
                    try {
                        array_push($inputs, ...$this->formulas->validate($property->formula->expression, $collection));
                    } catch (InvalidArgumentException) {
                        // populateResults reports invalid expressions in the cell.
                    }
                }
            }
        }
        $inputs = array_unique($inputs);
        $collections->load([
            'articles:id,workspace_id,collection_id,public_uuid,title,icon,icon_type,icon_color,created_at,updated_at',
            'articles.propertyValues' => fn ($q) => $q->whereIn('property_id', $inputs)->with(['options', 'person:id,name']),
            'articles.outgoingRelations' => fn ($q) => $q->whereIn('property_id', $inputs)->with('targetArticle:id,title'),
        ]);

        foreach ($collections as $collection) {
            $id = $collection->id;
            $schema = $collection->properties;
            $collection->setRelation('properties', $schema->whereIn('id', $inputs));
            // Formula dependencies may contain private or bulky repeater data. Keep them server-side.
            $this->formulas->populateResults($collection, $collection->articles);
            $collection->setRelation('properties', $visible[$id]);
            foreach ($collection->articles as $article) {
                $article->setRelation('propertyValues', $article->propertyValues->whereIn('property_id', $fields[$id] ?? [])->values());
                $article->setRelation('outgoingRelations', $article->outgoingRelations->whereIn('property_id', $fields[$id] ?? [])->values());
            }
            $tables[$id] = $this->charts->forCollection($collection, calculate: false);
            if ($preview) {
                $tables[$id]['properties'] = $schema;
            }
        }

        return $tables;
    }
}

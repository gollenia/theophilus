<?php

namespace App\Actions;

use App\Models\Article;
use App\Models\ArticleRelation;
use App\Models\Collection;
use App\Models\Property;
use App\Models\PropertyOption;
use App\Models\PropertyValue;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Facades\DB;

class SortCollectionEntries
{
    /**
     * @param  HasMany<Article, Collection>  $entries
     * @param  array<int, array{property_id?: int, direction?: string}>  $sorts
     */
    public function apply(HasMany $entries, Collection $collection, array $sorts): void
    {
        $ids = array_filter(array_column($sorts, 'property_id'));
        $properties = $ids ? ($collection->relationLoaded('properties')
            ? $collection->properties
            : $collection->properties()->whereKey($ids)->get())->keyBy('id') : collect();

        foreach ($sorts as $sort) {
            $direction = ($sort['direction'] ?? 'asc') === 'desc' ? 'desc' : 'asc';
            if (isset($sort['property_id']) && (int) $sort['property_id'] === 0) {
                $entries->orderBy('articles.title', $direction);

                continue;
            }
            $property = $properties->get($sort['property_id'] ?? null);
            if (! $property instanceof Property) {
                continue;
            }

            if ($property->type === 'formula') {
                continue;
            }

            if (in_array($property->type, ['select', 'multi_select', 'status'], true)) {
                $this->orderByProperty($entries,
                    PropertyOption::query()
                        ->select('property_options.position')
                        ->join('property_value_options', 'property_value_options.property_option_id', '=', 'property_options.id')
                        ->join('property_values', 'property_values.id', '=', 'property_value_options.property_value_id')
                        ->whereColumn('property_values.article_id', 'articles.id')
                        ->where('property_options.property_id', $property->id)
                        ->orderBy('property_options.position')->limit(1),
                    $direction,
                );

                continue;
            }

            if ($property->type === 'relation') {
                $this->orderByProperty($entries,
                    ArticleRelation::query()->select('targets.title')
                        ->join('articles as targets', 'targets.id', '=', 'article_relations.target_article_id')
                        ->whereColumn('article_relations.source_article_id', 'articles.id')
                        ->where('article_relations.property_id', $property->id)
                        ->where('targets.workspace_id', $collection->workspace_id)->whereNull('targets.deleted_at')
                        ->orderBy('targets.title')->limit(1),
                    $direction,
                );

                continue;
            }

            if ($property->type === 'person') {
                $this->orderByProperty($entries,
                    PropertyValue::query()->select('users.name')->join('users', 'users.id', '=', 'property_values.value_user_id')
                        ->whereColumn('property_values.article_id', 'articles.id')->where('property_values.property_id', $property->id),
                    $direction,
                );

                continue;
            }

            $column = match ($property->type) {
                'number', 'historical_date', 'rating', 'duration', 'repeater' => 'value_number',
                'date' => 'value_date',
                'boolean' => 'value_boolean',
                default => 'value_text',
            };
            $this->orderByProperty($entries,
                PropertyValue::query()
                    ->select($column)
                    ->whereColumn('property_values.article_id', 'articles.id')
                    ->where('property_id', $property->id),
                $direction,
            );
        }

        if ($sorts === []) {
            $entries->orderBy('articles.created_at');
        }
        $entries->orderBy('articles.id');

    }

    /**
     * @param  HasMany<Article, Collection>  $entries
     * @param  Builder<*>  $value
     * @param  'asc'|'desc'  $direction
     */
    private function orderByProperty(HasMany $entries, Builder $value, string $direction): void
    {
        $entries->orderBy($value, $direction);
        if (DB::connection($entries->getModel()->getConnectionName())->getDriverName() === 'pgsql') {
            // PostgreSQL reverses the default NULL ordering used by MariaDB and SQLite.
            $query = $entries->getQuery()->getQuery();
            $index = array_key_last($query->orders ?? []);
            if ($index !== null) {
                $query->orders[$index]['direction'] .= $direction === 'asc' ? ' nulls first' : ' nulls last';
            }
        }
    }
}

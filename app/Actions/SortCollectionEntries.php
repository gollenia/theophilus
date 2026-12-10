<?php

namespace App\Actions;

use App\Models\ArticleRelation;
use App\Models\Collection;
use App\Models\Property;
use App\Models\PropertyOption;
use App\Models\PropertyValue;
use Illuminate\Database\Eloquent\Relations\HasMany;

class SortCollectionEntries
{
    /** @param array<int, array{property_id?: int, direction?: string}> $sorts */
    public function apply(HasMany $entries, Collection $collection, array $sorts): void
    {
        foreach ($sorts as $sort) {
            if (isset($sort['property_id']) && (int) $sort['property_id'] === 0) {
                $entries->orderBy('articles.title', $sort['direction'] === 'desc' ? 'desc' : 'asc');

                continue;
            }
            $property = $collection->properties()->find($sort['property_id'] ?? null);
            if (! $property instanceof Property) {
                continue;
            }

            if ($property->type === 'formula') {
                continue;
            }

            if (in_array($property->type, ['select', 'multi_select', 'status'], true)) {
                $entries->orderBy(
                    PropertyOption::query()
                        ->select('property_options.position')
                        ->join('property_value_options', 'property_value_options.property_option_id', '=', 'property_options.id')
                        ->join('property_values', 'property_values.id', '=', 'property_value_options.property_value_id')
                        ->whereColumn('property_values.article_id', 'articles.id')
                        ->where('property_options.property_id', $property->id)
                        ->orderBy('property_options.position')->limit(1),
                    $sort['direction'] === 'desc' ? 'desc' : 'asc',
                );

                continue;
            }

            if ($property->type === 'relation') {
                $entries->orderBy(
                    ArticleRelation::query()->select('targets.title')
                        ->join('articles as targets', 'targets.id', '=', 'article_relations.target_article_id')
                        ->whereColumn('article_relations.source_article_id', 'articles.id')
                        ->where('article_relations.property_id', $property->id)
                        ->where('targets.workspace_id', $collection->workspace_id)->whereNull('targets.deleted_at')
                        ->orderBy('targets.title')->limit(1),
                    $sort['direction'] === 'desc' ? 'desc' : 'asc',
                );

                continue;
            }

            if ($property->type === 'person') {
                $entries->orderBy(
                    PropertyValue::query()->select('users.name')->join('users', 'users.id', '=', 'property_values.value_user_id')
                        ->whereColumn('property_values.article_id', 'articles.id')->where('property_values.property_id', $property->id),
                    $sort['direction'] === 'desc' ? 'desc' : 'asc',
                );

                continue;
            }

            $column = match ($property->type) {
                'number', 'historical_date', 'rating', 'duration' => 'value_number',
                'date' => 'value_date',
                'boolean' => 'value_boolean',
                default => 'value_text',
            };
            $entries->orderBy(
                PropertyValue::query()
                    ->select($column)
                    ->whereColumn('property_values.article_id', 'articles.id')
                    ->where('property_id', $property->id),
                $sort['direction'] === 'desc' ? 'desc' : 'asc',
            );
        }

        if ($sorts === []) {
            $entries->orderBy('articles.created_at');
        }
        $entries->orderBy('articles.id');

    }
}

<?php

namespace App\Services\Calendar;

use App\Models\Article;
use App\Models\User;
use Carbon\CarbonImmutable;

class CollectionDateSource implements CalendarEventSource
{
    public function entries(User $user, CarbonImmutable $start, CarbonImmutable $end): iterable
    {
        $rows = Article::query()
            ->join('collections', 'collections.id', '=', 'articles.collection_id')
            ->join('workspaces', 'workspaces.id', '=', 'collections.workspace_id')
            ->join('property_values', 'property_values.article_id', '=', 'articles.id')
            ->join('properties', 'properties.id', '=', 'property_values.property_id')
            ->whereColumn('properties.collection_id', 'collections.id')
            ->whereColumn('articles.workspace_id', 'collections.workspace_id')
            ->whereIn('articles.workspace_id', $user->workspaces()->select('workspaces.id'))
            ->whereNull('collections.archived_at')
            ->where('articles.is_template', false)
            ->where('properties.type', 'date')
            ->where('properties.configuration->show_in_calendar', true)
            ->where('property_values.value_date', '>=', $start->toDateString())
            ->where('property_values.value_date', '<', $end->toDateString())
            ->toBase()->get(['articles.id', 'articles.title', 'workspaces.slug', 'property_values.property_id', 'property_values.value_date']);

        foreach ($rows as $row) {
            $date = CarbonImmutable::parse($row->value_date);
            yield new CalendarEntry(
                id: 'collection_date:'.$row->id.':'.$row->property_id,
                type: 'collection_date',
                title: $row->title ?: 'Ohne Titel',
                start: $date->toDateString(),
                end: $date->addDay()->toDateString(),
                allDay: true,
                url: route('articles.show', ['workspace' => $row->slug, 'article' => $row->id], false),
                color: '#0f766e',
            );
        }
    }
}

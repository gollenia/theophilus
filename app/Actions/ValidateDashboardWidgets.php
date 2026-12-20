<?php

namespace App\Actions;

use App\Models\Collection;
use App\Models\Workspace;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Collection as SupportCollection;
use Illuminate\Validation\ValidationException;

class ValidateDashboardWidgets
{
    /** @param array<int, array<string, mixed>> $widgets */
    public function handle(Workspace $workspace, array $widgets): void
    {
        $collections = $this->collections($workspace->collections()->getQuery(), $widgets);
        $articleIds = array_filter(array_column($widgets, 'article_id'), fn ($id) => $id !== null);
        $articles = $articleIds ? $workspace->articles()->whereKey($articleIds)->where('is_template', false)->pluck('id')->flip() : collect();

        foreach ($widgets as $index => $widget) {
            if (isset($widget['article_id']) && ! $articles->has($widget['article_id'])) {
                throw ValidationException::withMessages(["widgets.$index.article_id" => 'Dokument nicht verfügbar.']);
            }
            $collection = $collections->get($widget['collection_id'] ?? null);
            if (isset($widget['collection_id']) && ! $collection) {
                throw ValidationException::withMessages(["widgets.$index.collection_id" => 'Sammlung nicht verfügbar.']);
            }
            $this->validateWidget($collection, $widget);
        }
    }

    /**
     * @param  Builder<Collection>  $query
     * @param  array<int, array<string, mixed>>  $widgets
     * @return SupportCollection<int, Collection>
     */
    public function collections(Builder $query, array $widgets): SupportCollection
    {
        $ids = array_unique(array_filter(array_column($widgets, 'collection_id')));
        if (! $ids) {
            return collect();
        }
        $entries = collect($widgets)->pluck('countdown.entry_id')->filter()->unique()->all();
        $query->with('properties');
        if (collect($widgets)->whereIn('type', ['map', 'metric', 'chart'])->isNotEmpty()) {
            $query->with('properties.options:id,property_id');
        }
        if ($entries) {
            $query->with(['articles' => fn ($articles) => $articles->whereKey($entries)->where('is_template', false)
                ->select('id', 'collection_id', 'workspace_id')]);
        }

        return $query->whereKey($ids)->get()->keyBy('id');
    }

    /** @param array<string, mixed> $widget */
    public function validateWidget(?Collection $collection, array $widget): void
    {
        $maxColumns = ($widget['grid_version'] ?? null) === 3 ? 512 : 12;
        if ($maxColumns < $widget['x'] + $widget['w'] || ($widget['type'] === 'article' && empty($widget['article_id']))) {
            throw ValidationException::withMessages(['widgets' => 'Ungültiges Widget oder ungültige Rasterposition.']);
        }
        if ($widget['type'] === 'collection_table') {
            $this->validateCollectionWidget($collection, $widget);
        }
        if ($widget['type'] === 'map') {
            $property = $collection?->properties->firstWhere('id', $widget['map']['property_id'] ?? null);
            if (! $property || $property->type !== 'location') {
                throw ValidationException::withMessages(['widgets' => 'Wähle ein Standortfeld aus der Sammlung.']);
            }
            $this->validateWidgetFilters($collection, $widget['map']['filters'] ?? []);
        }
        if ($widget['type'] === 'metric') {
            $metric = $widget['metric'];
            if (! $collection) {
                throw ValidationException::withMessages(['widgets' => 'Wähle eine Sammlung für die Kennzahl.']);
            }
            $this->validateAggregation($collection, $metric);
            $this->validateWidgetFilters($collection, $metric['filters'] ?? []);
        }
        if ($widget['type'] === 'chart') {
            $this->validateChartWidget($collection, $widget);
        }
        if ($widget['type'] === 'countdown' && ($widget['countdown']['source'] ?? null) === 'collection' && ! empty($widget['collection_id'])) {
            $propertyId = $widget['countdown']['property_id'] ?? null;
            $entryId = $widget['countdown']['entry_id'] ?? null;
            if (! $collection || ($propertyId && ! $collection->properties->where('type', 'date')->contains('id', $propertyId))
                || ($entryId && ! $collection->articles->where('workspace_id', $collection->workspace_id)->contains('id', $entryId))) {
                throw ValidationException::withMessages(['widgets' => 'Der Countdown enthält eine ungültige Sammlung, Datumseigenschaft oder Seite.']);
            }
        }
    }

    /** @param array<string, mixed> $widget */
    private function validateCollectionWidget(?Collection $collection, array $widget): void
    {
        $ids = $widget['property_ids'] ?? [];
        if (! $collection || $collection->properties->whereIn('id', $ids)->count() !== count($ids)) {
            throw ValidationException::withMessages(['widgets' => 'Ungültige Collection oder Properties.']);
        }
    }

    /** @param array<string, mixed> $widget */
    private function validateChartWidget(?Collection $collection, array $widget): void
    {
        $chart = $widget['chart'] ?? null;
        if (! $collection || ! $chart) {
            throw ValidationException::withMessages(['widgets' => 'Diagramm benötigt eine Collection und Einstellungen.']);
        }
        $categoryId = $chart['category']['property_id'] ?? null;
        $category = $collection->properties->firstWhere('id', $categoryId);
        if (($categoryId !== null && (! $category || ! in_array($category->type, ['text', 'select', 'boolean', 'date', 'number'], true))) || (($chart['category']['date_interval'] ?? null) !== null && $category?->type !== 'date')) {
            throw ValidationException::withMessages(['widgets' => 'Ungültige Kategorie.']);
        }
        foreach ($chart['series'] as $series) {
            $this->validateAggregation($collection, $series);
            if ($series['aggregation'] !== 'count' && ! empty($series['filters'])) {
                throw ValidationException::withMessages(['widgets' => 'Bedingungen sind nur für Anzahl verfügbar.']);
            }
        }
        $filters = $chart['filters'] ?? [];
        $pie = $chart['pie'] ?? null;
        if ($pie) {
            $rangeProperty = $collection->properties->firstWhere('id', $pie['range_property_id'] ?? null);
            if (($pie['range_property_id'] ?? null) !== null && (! $rangeProperty || ! in_array($rangeProperty->type, ['number', 'formula'], true))) {
                throw ValidationException::withMessages(['widgets' => 'Wertebereiche benötigen eine Zahlen- oder Formel-Property.']);
            }
            if ($pie['mode'] === 'ranges' && (! $rangeProperty || empty($pie['ranges']))) {
                throw ValidationException::withMessages(['widgets' => 'Wähle eine Zahlen-Property und mindestens einen Wertebereich.']);
            }
            if ($pie['mode'] === 'custom' && empty($pie['slices'])) {
                throw ValidationException::withMessages(['widgets' => 'Erstelle mindestens ein Tortenstück.']);
            }
            foreach ($pie['ranges'] as $range) {
                if (($range['min'] === null && $range['max'] === null) || ($range['min'] !== null && $range['max'] !== null && $range['min'] >= $range['max'])) {
                    throw ValidationException::withMessages(['widgets' => 'Ungültiger Wertebereich.']);
                }
            }
            foreach ($pie['slices'] as $slice) {
                if (empty($slice['filters'])) {
                    throw ValidationException::withMessages(['widgets' => 'Jedes Tortenstück benötigt eine Bedingung.']);
                }
                array_push($filters, ...$slice['filters']);
            }
            $labels = array_column(match ($pie['mode']) {
                'ranges' => $pie['ranges'],
                'custom' => $pie['slices'],
                default => [],
            }, 'label');
            if (count($labels) !== count(array_unique($labels))) {
                throw ValidationException::withMessages(['widgets' => 'Tortenstücke benötigen unterschiedliche Namen.']);
            }
        }
        foreach ($chart['series'] as $series) {
            foreach ($series['filters'] ?? [] as $filter) {
                $filters[] = $filter;
            }
        }
        $this->validateWidgetFilters($collection, $filters);
    }

    /** @param array<string, mixed> $series */
    private function validateAggregation(Collection $collection, array $series): void
    {
        $property = $collection->properties->firstWhere('id', $series['property_id'] ?? null);
        if ($series['aggregation'] === 'count' && ($series['property_id'] ?? null) !== null) {
            throw ValidationException::withMessages(['widgets' => 'Anzahl benötigt keine Zahlen-Property.']);
        }
        if ($series['aggregation'] !== 'count' && (! $property || ! in_array($property->type, ['number', 'formula'], true))) {
            throw ValidationException::withMessages(['widgets' => 'Wähle ein Zahlen- oder Formelfeld aus der Sammlung.']);
        }
    }

    /** @param array<int, array<string, mixed>> $filters */
    private function validateWidgetFilters(Collection $collection, array $filters): void
    {
        foreach ($filters as $filter) {
            $property = $collection->properties->firstWhere('id', (int) $filter['field']);
            $operators = match ($property?->type) {
                'text' => ['=', '!=', 'contains', 'not_contains'],
                'number', 'formula', 'date' => ['=', '!=', '>', '>=', '<', '<='],
                'boolean', 'select', 'status' => ['=', '!='],
                default => [],
            };
            if (! $property || ! in_array($filter['operator'], $operators, true)
                || (in_array($property->type, ['number', 'formula'], true) && ! is_numeric($filter['value']))
                || ($property->type === 'date' && (! preg_match('/^(\d{4})-(\d{2})-(\d{2})$/', $filter['value'], $dateParts) || ! checkdate((int) $dateParts[2], (int) $dateParts[3], (int) $dateParts[1])))
                || ($property->type === 'boolean' && ! in_array($filter['value'], ['true', 'false'], true))
                || (in_array($property->type, ['select', 'status'], true) && ! $property->options->contains('id', $filter['value']))) {
                throw ValidationException::withMessages(['widgets' => 'Ungültiger Widgetfilter.']);
            }
        }
    }
}

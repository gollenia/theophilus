<?php

namespace App\Actions;

use App\Models\Collection;
use App\Models\Workspace;
use Illuminate\Validation\ValidationException;

class ValidateDashboardWidgets
{
    /** @param array<int, array<string, mixed>> $widgets */
    public function handle(Workspace $workspace, array $widgets): void
    {
        foreach ($widgets as $widget) {
            if ($widget['x'] + $widget['w'] > 12 || ($widget['type'] === 'article' && empty($widget['article_id']))) {
                throw ValidationException::withMessages(['widgets' => 'Ungültiges Widget oder ungültige Rasterposition.']);
            }
            if ($widget['type'] === 'collection_table') {
                $this->validateCollectionWidget($workspace, $widget);
            }
            if ($widget['type'] === 'chart') {
                $this->validateChartWidget($workspace, $widget);
            }
        }
    }

    /** @param array<string, mixed> $widget */
    private function validateCollectionWidget(Workspace $workspace, array $widget): void
    {
        $ids = $widget['property_ids'] ?? [];
        $collection = $workspace->collections()->whereKey($widget['collection_id'] ?? null)->first();
        if (! $collection || $collection->properties()->whereIn('id', $ids)->count() !== count($ids)) {
            throw ValidationException::withMessages(['widgets' => 'Ungültige Collection oder Properties.']);
        }
    }

    /** @param array<string, mixed> $widget */
    private function validateChartWidget(Workspace $workspace, array $widget): void
    {
        $collection = $workspace->collections()->with('properties')->whereKey($widget['collection_id'] ?? null)->first();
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
            $property = $collection->properties->firstWhere('id', $series['property_id'] ?? null);
            if ($series['aggregation'] === 'count' && ($series['property_id'] ?? null) !== null) {
                throw ValidationException::withMessages(['widgets' => 'Anzahl benötigt keine Zahlen-Property.']);
            }
            if ($series['aggregation'] !== 'count' && (! $property || ! in_array($property->type, ['number', 'formula'], true))) {
                throw ValidationException::withMessages(['widgets' => 'Datenreihen benötigen eine Zahlen- oder Formel-Property.']);
            }
            if ($series['aggregation'] !== 'count' && ! empty($series['filters'])) {
                throw ValidationException::withMessages(['widgets' => 'Bedingungen sind nur für Anzahl verfügbar.']);
            }
        }
        $filters = $chart['filters'] ?? [];
        foreach ($chart['series'] as $series) {
            foreach ($series['filters'] ?? [] as $filter) {
                $filters[] = $filter;
            }
        }
        $this->validateChartFilters($collection, $filters);
    }

    /** @param array<int, array<string, mixed>> $filters */
    private function validateChartFilters(Collection $collection, array $filters): void
    {
        foreach ($filters as $filter) {
            $property = $collection->properties->firstWhere('id', (int) $filter['field']);
            $operators = match ($property?->type) {
                'text' => ['=', '!=', 'contains'],
                'number', 'formula', 'date' => ['=', '!=', '>', '>=', '<', '<='],
                'boolean', 'select', 'status' => ['=', '!='],
                default => [],
            };
            if (! $property || ! in_array($filter['operator'], $operators, true)
                || (in_array($property->type, ['number', 'formula'], true) && ! is_numeric($filter['value']))
                || ($property->type === 'date' && (! preg_match('/^(\d{4})-(\d{2})-(\d{2})$/', $filter['value'], $dateParts) || ! checkdate((int) $dateParts[2], (int) $dateParts[3], (int) $dateParts[1])))
                || ($property->type === 'boolean' && ! in_array($filter['value'], ['true', 'false'], true))
                || (in_array($property->type, ['select', 'status'], true) && ! $property->options()->whereKey($filter['value'])->exists())) {
                throw ValidationException::withMessages(['widgets' => 'Ungültiger Diagrammfilter.']);
            }
        }
    }
}

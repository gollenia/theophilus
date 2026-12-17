import { displayValue } from '../views/EntryPropertyList';
import type { CollectionEntry, CollectionProperty } from '../views/table/types';
import { type ChartFilter, matchesChartFilters } from './chartFilters';
import { chartPieData } from './chartPieData';

export type ChartSettings = {
    chart_type: 'bar' | 'line' | 'area' | 'pie' | 'gauge';
    gauge_max?: number;
    orientation: 'horizontal' | 'vertical';
    category: { property_id: number | null; date_interval: 'day' | 'month' | 'year' | null };
    series: {
        property_id: number | null;
        aggregation: 'count' | 'sum' | 'avg' | 'min' | 'max';
        label: string | null;
        filters?: ChartFilter[];
    }[];
    sort: { by: 'category' | 'value'; direction: 'asc' | 'desc' };
    limit: number | null;
    show_legend: boolean;
    show_grid: boolean;
    filters?: ChartFilter[];
    pie?: {
        mode: 'property' | 'ranges' | 'custom';
        range_property_id: number | null;
        ranges: { id: string; label: string; min: number | null; max: number | null }[];
        slices: { id: string; label: string; filters: ChartFilter[] }[];
    };
};

export const defaultChartSettings: ChartSettings = {
    chart_type: 'bar',
    orientation: 'vertical',
    category: { property_id: null, date_interval: null },
    series: [{ property_id: null, aggregation: 'count', label: 'Anzahl' }],
    sort: { by: 'category', direction: 'asc' },
    limit: null,
    show_legend: true,
    show_grid: true,
};

export function chartData(
    entries: CollectionEntry[],
    properties: CollectionProperty[],
    settings: ChartSettings,
): Record<string, string | number>[] {
    if (settings.chart_type === 'pie' && settings.pie && settings.pie.mode !== 'property') {
        return chartPieData(entries, properties, settings.pie, settings.filters ?? []);
    }
    const category = properties.find((property) => property.id === settings.category.property_id);
    const groups = new Map<string, number[][]>();
    const categorySortKeys = new Map<string, string>();
    for (const entry of entries) {
        if (!matchesChartFilters(entry, properties, settings.filters ?? [])) continue;
        let name = settings.chart_type === 'gauge' ? 'Gesamt' : category ? displayValue(entry, category) : entry.title;
        if (
            settings.chart_type !== 'gauge' &&
            category?.type === 'date' &&
            settings.category.date_interval &&
            settings.category.date_interval !== 'day'
        ) {
            const date = entry.property_values.find((value) => value.property_id === category.id)?.value_date;
            name = date ? date.slice(0, settings.category.date_interval === 'year' ? 4 : 7) : '';
        }
        name ||= 'Ohne Wert';
        if (category?.type === 'date') {
            const date = entry.property_values.find((value) => value.property_id === category.id)?.value_date;
            categorySortKeys.set(name, date ?? '');
        }
        if (!groups.has(name))
            groups.set(
                name,
                settings.series.map(() => []),
            );
        const values = groups.get(name);
        if (!values) continue;
        settings.series.forEach((series, index) => {
            if (series.aggregation === 'count') {
                if (matchesChartFilters(entry, properties, series.filters ?? [])) values[index].push(1);
                return;
            }
            const property = properties.find((item) => item.id === series.property_id);
            const raw =
                property?.type === 'formula'
                    ? entry.formula_results?.[property.id]?.value
                    : entry.property_values.find((value) => value.property_id === property?.id)?.value_number;
            if (
                typeof raw !== 'boolean' &&
                raw !== null &&
                raw !== undefined &&
                raw !== '' &&
                Number.isFinite(Number(raw))
            )
                values[index].push(Number(raw));
        });
    }
    const result = Array.from(groups, ([name, values]) => {
        const point: Record<string, string | number> = { name };
        settings.series.forEach((series, index) => {
            const numbers = values[index];
            point[`series${index}`] = !numbers.length
                ? 0
                : series.aggregation === 'min'
                  ? Math.min(...numbers)
                  : series.aggregation === 'max'
                    ? Math.max(...numbers)
                    : numbers.reduce((a, b) => a + b, 0) / (series.aggregation === 'avg' ? numbers.length : 1);
        });
        return point;
    });
    result.sort(
        (a, b) =>
            (settings.sort.by === 'value'
                ? Number(a.series0) - Number(b.series0)
                : (categorySortKeys.get(String(a.name)) ?? String(a.name)).localeCompare(
                      categorySortKeys.get(String(b.name)) ?? String(b.name),
                      'de',
                      { numeric: true },
                  )) * (settings.sort.direction === 'asc' ? 1 : -1),
    );
    return settings.limit ? result.slice(0, settings.limit) : result;
}

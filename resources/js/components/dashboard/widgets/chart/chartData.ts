import i18n from 'i18next';
import { displayValue } from '../../../views/EntryPropertyList';
import type { CollectionEntry, CollectionProperty } from '../../../views/table/types';
import { type Aggregation, aggregate } from '../aggregation';
import { type ChartFilter, matchesChartFilters } from './chartFilters';
import { chartMeasurements, type Measurement, measurementId, measurementValues } from './chartMeasurements';
import { chartPieData } from './chartPieData';

import { repeaterPoints } from './repeaterChart';

export type ChartSettings = {
    chart_type: 'bar' | 'line' | 'area' | 'pie' | 'gauge';
    gauge_max?: number;
    orientation: 'horizontal' | 'vertical';
    category: {
        property_id: number | null;
        entry_id?: number;
        repeater_field?: string | null;
        date_interval: 'day' | 'month' | 'year' | null;
    };
    series: (Measurement & {
        aggregation: Aggregation;
        label: string | null;
        filters?: ChartFilter[];
    })[];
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
    series: [
        {
            property_id: null,
            aggregation: 'count',
            label: null,
        },
    ],
    sort: { by: 'category', direction: 'asc' },
    limit: null,
    show_legend: true,
    show_grid: true,
};

export function chartData(
    entries: CollectionEntry[],
    properties: CollectionProperty[],
    settings: ChartSettings,
    formats: Parameters<typeof displayValue>[2],
): Record<string, string | number>[] {
    if (settings.chart_type === 'pie' && settings.pie && settings.pie.mode !== 'property') {
        return chartPieData(entries, properties, settings.pie, settings.filters ?? []);
    }
    const category = properties.find((property) => property.id === settings.category.property_id);
    if (settings.category.entry_id != null) {
        if (category?.type !== 'repeater') return [];
        return repeaterPoints(
            entries.filter(
                (entry) =>
                    entry.id === settings.category.entry_id &&
                    matchesChartFilters(entry, properties, settings.filters ?? []),
            ),
            category,
            settings,
            formats.formatField,
            i18n.language,
        );
    }
    const measurements = chartMeasurements(properties);
    const sources = settings.series.map((series) => measurements.find((m) => m.value === measurementId(series)));
    const groups = new Map<string, number[][]>();
    const categorySortKeys = new Map<string, string>();
    for (const entry of entries) {
        if (!matchesChartFilters(entry, properties, settings.filters ?? [])) continue;
        let name =
            settings.chart_type === 'gauge'
                ? i18n.t('dashboard:total')
                : category
                  ? displayValue(entry, category, formats)
                  : entry.title;
        if (
            settings.chart_type !== 'gauge' &&
            category?.type === 'date' &&
            settings.category.date_interval &&
            settings.category.date_interval !== 'day'
        ) {
            const date = entry.property_values.find((value) => value.property_id === category.id)?.value_date;
            name = date ? date.slice(0, settings.category.date_interval === 'year' ? 4 : 7) : '';
        }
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
            for (const value of measurementValues(entry, sources[index])) values[index].push(value);
        });
    }
    // A missing measurement must not introduce a zero into a trend line.
    if (settings.chart_type === 'line' && settings.series.every((s) => s.aggregation !== 'count')) {
        for (const [name, values] of groups) {
            if (values.every((numbers) => numbers.length === 0)) groups.delete(name);
        }
    }
    const result = Array.from(groups, ([name, values]) => {
        const point: Record<string, string | number> = { name };
        settings.series.forEach((series, index) => {
            point[`series${index}`] = aggregate(values[index], series.aggregation) ?? 0;
        });
        return point;
    });
    result.sort(
        (a, b) =>
            (settings.sort.by === 'value'
                ? Number(a.series0) - Number(b.series0)
                : (categorySortKeys.get(String(a.name)) ?? String(a.name)).localeCompare(
                      categorySortKeys.get(String(b.name)) ?? String(b.name),
                      i18n.language,
                      { numeric: true },
                  )) * (settings.sort.direction === 'asc' ? 1 : -1),
    );
    const points = settings.limit ? result.slice(0, settings.limit) : result;
    return points.map((point) => (point.name ? point : { ...point, name: i18n.t('dashboard:withoutValue') }));
}

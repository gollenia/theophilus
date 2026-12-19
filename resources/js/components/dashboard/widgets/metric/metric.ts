import type { CollectionEntry, CollectionProperty } from '@/components/views/table/types';
import { type Aggregation, aggregate, numericValue } from '../aggregation.ts';
import { type ChartFilter, matchesChartFilters } from '../chart/chartFilters.ts';

export type MetricSettings = {
    aggregation: Aggregation;
    property_id?: number | null;
    filters?: ChartFilter[];
    unit?: string | null;
};

export function metricValue(entries: CollectionEntry[], properties: CollectionProperty[], settings: MetricSettings) {
    const property = properties.find((item) => item.id === settings.property_id);
    const numbers: number[] = [];
    let count = 0;
    for (const entry of entries) {
        if (!matchesChartFilters(entry, properties, settings.filters ?? [])) continue;
        count++;
        if (settings.aggregation === 'count' || !property) continue;
        const value = numericValue(entry, property);
        if (value !== null) numbers.push(value);
    }
    return settings.aggregation === 'count' ? count : aggregate(numbers, settings.aggregation);
}

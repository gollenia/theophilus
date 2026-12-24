import { fieldValue, numericField, type RepeaterField, readRows } from '../../../views/table/repeater.ts';
import type { CollectionEntry, CollectionProperty } from '../../../views/table/types';
import type { ChartSettings } from './chartData';

export function repeaterSettings(
    settings: ChartSettings,
    property: CollectionProperty,
    entryId: number,
): ChartSettings {
    const field = property.configuration?.fields?.find(numericField);
    return {
        ...settings,
        category: { property_id: property.id, entry_id: entryId, date_interval: null },
        series: [{ property_id: property.id, repeater_field: field?.key, aggregation: 'sum', label: null }],
        sort: { by: 'category', direction: 'asc' },
        limit: null,
    };
}

export function repeaterPoints(
    entries: CollectionEntry[],
    property: CollectionProperty,
    settings: ChartSettings,
    formatField: (field: RepeaterField, value: string | number | boolean | null) => string,
    language: string,
) {
    const entry = entries.find((item) => item.id === settings.category.entry_id);
    const fields = property.configuration?.fields ?? [];
    const axis = fields.find((field) => field.key === settings.category.repeater_field);
    if (!entry || (settings.category.repeater_field && !axis)) return [];
    const measures = settings.series.map((series) =>
        fields.find(
            (field) => series.property_id === property.id && field.key === series.repeater_field && numericField(field),
        ),
    );
    const text = entry.property_values.find((value) => value.property_id === property.id)?.value_text;
    const points = readRows(text).flatMap((row, index) => {
        const key = axis ? fieldValue(axis, row) : index + 1;
        if (key == null || key === '') return [];
        const point: Record<string, string | number> = {};
        measures.forEach((field, i) => {
            const value = field && fieldValue(field, row);
            if (typeof value === 'number' && Number.isFinite(value)) point[`series${i}`] = value;
        });
        if (!Object.keys(point).length) return [];
        point.name = axis ? formatField(axis, key) : String(key);
        return [{ key: settings.sort.by === 'value' ? point.series0 : key, point }];
    });
    const direction = settings.sort.direction === 'asc' ? 1 : -1;
    const collator = new Intl.Collator(language, { numeric: true });
    points.sort(({ key: a }, { key: b }) => {
        if (a == null || b == null) return Number(a == null) - Number(b == null);
        return (
            direction *
            (typeof a === 'number' && typeof b === 'number' ? a - b : collator.compare(String(a), String(b)))
        );
    });
    return points.slice(0, settings.limit ?? points.length).map(({ point }) => point);
}

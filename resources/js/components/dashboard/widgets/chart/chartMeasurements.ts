import { fieldValue, numericField, type RepeaterField, readRows } from '../../../views/table/repeater.ts';
import type { CollectionEntry, CollectionProperty } from '../../../views/table/types';
import { numericValue } from '../aggregation.ts';

export type Measurement = { property_id: number | null; repeater_field?: string | null };

export function measurementId(source: Measurement) {
    return source.repeater_field ? `${source.property_id}:${source.repeater_field}` : String(source.property_id ?? '');
}

export function chartMeasurements(properties: CollectionProperty[]) {
    const options: {
        value: string;
        label: string;
        property: CollectionProperty;
        field?: RepeaterField;
        unit?: string | null;
    }[] = [];
    for (const property of properties) {
        const config = property.configuration;
        if (property.type === 'number' || property.type === 'formula') {
            options.push({ value: String(property.id), label: property.name, property, unit: config?.unit });
        }
        if (property.type !== 'repeater') continue;
        for (const field of config?.fields ?? []) {
            if (!numericField(field)) continue;
            const unit = field.unit ?? (config?.preview?.field === field.key ? config.preview.unit : null);
            options.push({
                value: measurementId({ property_id: property.id, repeater_field: field.key }),
                label: `${property.name} › ${field.label}`,
                property,
                field,
                unit,
            });
        }
    }
    return options;
}

export function measurementValues(
    entry: CollectionEntry,
    source: ReturnType<typeof chartMeasurements>[number] | undefined,
): number[] {
    if (!source) return [];
    const { property, field } = source;
    if (!field) {
        const value = numericValue(entry, property);
        return value === null ? [] : [value];
    }
    const text = entry.property_values.find((value) => value.property_id === property.id)?.value_text;
    return readRows(text)
        .map((row) => fieldValue(field, row))
        .filter((v): v is number => typeof v === 'number' && Number.isFinite(v));
}

import type { CollectionEntry, CollectionProperty } from '@/components/views/table/types';

export const aggregations = {
    count: 'Anzahl',
    sum: 'Summe',
    avg: 'Durchschnitt',
    min: 'Minimum',
    max: 'Maximum',
} as const;
export type Aggregation = keyof typeof aggregations;

export function numericValue(entry: CollectionEntry, property: CollectionProperty): number | null {
    const formula = property.type === 'formula' ? entry.formula_results?.[property.id] : undefined;
    if (formula?.error) return null;
    const raw =
        property.type === 'formula'
            ? formula?.value
            : entry.property_values.find((value) => value.property_id === property.id)?.value_number;
    if (typeof raw !== 'number' && (typeof raw !== 'string' || !raw.trim())) return null;
    const number = Number(raw);
    return Number.isFinite(number) ? number : null;
}

export function aggregate(numbers: number[], method: Aggregation): number | null {
    if (method === 'count') return numbers.length;
    if (numbers.length === 0) return null;
    if (method === 'min') return numbers.reduce((a, b) => Math.min(a, b));
    if (method === 'max') return numbers.reduce((a, b) => Math.max(a, b));
    const sum = numbers.reduce((a, b) => a + b, 0);
    return method === 'avg' ? sum / numbers.length : sum;
}

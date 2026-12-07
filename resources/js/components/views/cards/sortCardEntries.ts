import type { CollectionEntry, CollectionProperty, SortRule } from '../table/types';

export const cardSortableTypes = [
    'text',
    'email',
    'number',
    'rating',
    'duration',
    'url',
    'person',
    'date',
    'historical_date',
    'boolean',
    'select',
    'status',
];

export function sortCardEntries(
    entries: CollectionEntry[],
    properties: CollectionProperty[],
    rules: SortRule[],
): CollectionEntry[] {
    const activeRules = rules.flatMap((rule) => {
        const property = properties.find(
            (item) => item.id === rule.property_id && cardSortableTypes.includes(item.type),
        );
        return property ? [{ rule, property }] : [];
    });
    if (!activeRules.length) return entries;

    function value(entry: CollectionEntry, property: CollectionProperty): string | number | null {
        const stored = entry.property_values.find((item) => item.property_id === property.id);
        if (!stored) return null;
        if (property.type === 'person') return stored.person?.name ?? null;
        if (
            property.type === 'number' ||
            property.type === 'rating' ||
            property.type === 'duration' ||
            property.type === 'historical_date'
        ) {
            if (stored.value_number === null || stored.value_number === '') return null;
            const number = Number(stored.value_number);
            return Number.isFinite(number) ? number : null;
        }
        if (property.type === 'boolean') return stored.value_boolean == null ? null : Number(stored.value_boolean);
        if (property.type === 'select' || property.type === 'status') return stored.options[0]?.position ?? null;
        const result = property.type === 'date' ? stored.value_date : stored.value_text;
        return result || null;
    }
    return [...entries].sort((a, b) => {
        for (const { rule, property } of activeRules) {
            const left = value(a, property);
            const right = value(b, property);
            if (left === null || right === null) {
                if (left !== right) return left === null ? 1 : -1;
                continue;
            }
            const comparison =
                typeof left === 'number' && typeof right === 'number'
                    ? left - right
                    : String(left).localeCompare(String(right), undefined, { numeric: true, sensitivity: 'base' });
            if (comparison) return rule.direction === 'desc' ? -comparison : comparison;
        }
        return 0;
    });
}

import type { CollectionEntry, CollectionProperty } from '../views/table/types';

export type ChartFilter = { id?: string; field: string; operator: string; value: string };

export function matchesChartFilters(
    entry: CollectionEntry,
    properties: CollectionProperty[],
    filters: ChartFilter[],
): boolean {
    return filters.every((filter) => {
        const property = properties.find((item) => String(item.id) === filter.field);
        const value = entry.property_values.find((item) => String(item.property_id) === filter.field);
        if (!property || (!value && property.type !== 'formula')) return false;
        let actual: string | number | null = null;
        if (property.type === 'text') actual = value?.value_text ?? null;
        if (property.type === 'number' && value?.value_number != null) actual = Number(value.value_number);
        if (property.type === 'formula') {
            const result = entry.formula_results?.[property.id];
            if (
                !result?.error &&
                result?.value !== null &&
                result?.value !== undefined &&
                result.value !== '' &&
                typeof result.value !== 'boolean' &&
                (typeof result.value !== 'string' || result.value.trim() !== '') &&
                Number.isFinite(Number(result.value))
            )
                actual = Number(result.value);
        }
        if (property.type === 'date') actual = value?.value_date?.slice(0, 10) ?? null;
        if (property.type === 'boolean' && value?.value_boolean != null)
            actual = value.value_boolean ? 'true' : 'false';
        if (property.type === 'select' || property.type === 'status')
            actual = value?.options[0] ? String(value.options[0].id) : null;
        if (actual === null) return false;
        const expected =
            property.type === 'number' || property.type === 'formula' ? Number(filter.value) : filter.value;
        switch (filter.operator) {
            case '=':
                return actual === expected;
            case '!=':
                return actual !== expected;
            case 'contains':
                return String(actual).toLocaleLowerCase().includes(String(expected).toLocaleLowerCase());
            case 'not_contains':
                return !String(actual).toLocaleLowerCase().includes(String(expected).toLocaleLowerCase());
            case '>':
                return actual > expected;
            case '>=':
                return actual >= expected;
            case '<':
                return actual < expected;
            case '<=':
                return actual <= expected;
            default:
                return false;
        }
    });
}

import { type CollectionFilterRule, type CollectionFilters, filterByProperties } from '../views/collectionFilters.ts';
import type { CollectionProperty } from '../views/table/types';
import { type Catalog, catalogDisplayValue, type Field, type ManagedItem } from './catalog.ts';

export function catalogProperties(fields: Field[], items: ManagedItem[]): CollectionProperty[] {
    const properties: CollectionProperty[] = fields.map((field, index) => ({
        id: index + 1,
        name: field.label,
        type: field.type,
        options: (field.options ?? []).map((label, position) => ({ id: position + 1, position, label })),
    }));
    if (!fields.some((field) => field.reference === 'self')) return properties;
    const byCode = new Map(items.map((item) => [item.code, item]));
    fields.forEach((field, index) => {
        if (field.reference !== 'self') return;
        const choices: NonNullable<Catalog['items']> = {};
        for (const item of items) {
            const code = item.values[field.key];
            if (item.deleted || typeof code !== 'string' || Object.hasOwn(choices, code)) continue;
            const target = byCode.get(code);
            // Existing links remain filterable even if their target is no longer selectable.
            if (target) choices[code] = { ...target, disabled: false, deleted: false };
        }
        properties[index].catalog = { code: field.key, name: field.label, provided: true, fields: [], items: choices };
    });
    return properties;
}

export function catalogFilterValue(item: ManagedItem, field: Field) {
    const value = item.values[field.key];
    if (value == null || value === '') return null;
    if (field.type === 'select') {
        const index = field.options?.indexOf(String(value)) ?? -1;
        return index < 0 ? null : String(index + 1);
    }
    return typeof value === 'boolean' ? String(value) : value;
}

export function matchesCatalogValue(rule: CollectionFilterRule, propertyId: number, value: string | number) {
    return (
        rule.property_id === propertyId &&
        rule.operator === 'is' &&
        rule.value.toLocaleLowerCase() === String(value).toLocaleLowerCase()
    );
}

export function toggleCatalogFilter(
    filters: CollectionFilters,
    propertyId: number,
    value: string | number,
): CollectionFilters {
    const remaining = filters.rules.filter((rule) => !matchesCatalogValue(rule, propertyId, value));
    if (remaining.length === filters.rules.length) {
        remaining.push({ property_id: propertyId, operator: 'is', value: String(value) });
    }
    return { ...filters, rules: remaining };
}

export function filterCatalog(
    items: ManagedItem[],
    fields: Field[],
    filters: CollectionFilters,
    disabledOnly: boolean,
    properties = catalogProperties(fields, items),
) {
    return filterByProperties(
        items.filter((item) => !item.deleted && Boolean(item.disabled) === disabledOnly),
        properties,
        filters,
        (item, property, rule) => {
            if (property.id === 0) return [item.name];
            const field = fields[property.id - 1];
            if (field.reference === 'self' && (rule.operator === 'contains' || rule.operator === 'not_contains')) {
                const label = catalogDisplayValue(field, item.values[field.key], property.catalog?.items);
                return label ? [String(label)] : [];
            }
            const value = catalogFilterValue(item, field);
            return value === null ? [] : [value];
        },
    );
}

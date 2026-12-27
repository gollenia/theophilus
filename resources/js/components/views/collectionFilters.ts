import de from '../../locales/de/collections.json' with { type: 'json' };
import en from '../../locales/en/collections.json' with { type: 'json' };
import { catalogIds, catalogNames } from '../catalogs/catalog.ts';
import { computedPropertyTypes, computedPropertyValue } from './table/computedProperty.ts';
import { formatHistoricalDate } from './table/historicalDate.ts';
import { fieldValue, type RepeaterField, type RepeaterRow, readRows } from './table/repeater.ts';
import type { CollectionEntry, CollectionProperty, PropertyType } from './table/types';

export type FilterOperator =
    | 'any_of'
    | 'none_of'
    | 'all_of'
    | 'contains'
    | 'not_contains'
    | 'is'
    | 'is_not'
    | 'gt'
    | 'gte'
    | 'lt'
    | 'lte'
    | 'empty'
    | 'not_empty';
export type CollectionFilterRule = {
    id?: string;
    field?: string;
    type?: PropertyType;
    property_id: number;
    operator: FilterOperator;
    value: string;
};
export type CollectionFilters = { combinator: 'and' | 'or'; rules: CollectionFilterRule[] };

export const emptyCollectionFilters: CollectionFilters = { combinator: 'and', rules: [] };

const storedOperators: FilterOperator[] = [
    'any_of',
    'none_of',
    'all_of',
    'contains',
    'not_contains',
    'is',
    'is_not',
    'gt',
    'gte',
    'lt',
    'lte',
    'empty',
    'not_empty',
];

export function readCollectionFilters(storage: Pick<Storage, 'getItem'>, key: string): CollectionFilters {
    try {
        const data: unknown = JSON.parse(storage.getItem(key) ?? 'null');
        if (!data || typeof data !== 'object' || !('rules' in data) || !Array.isArray(data.rules))
            return emptyCollectionFilters;
        return {
            combinator: 'combinator' in data && data.combinator === 'or' ? 'or' : 'and',
            rules: data.rules.filter(
                (rule): rule is CollectionFilterRule =>
                    rule &&
                    typeof rule === 'object' &&
                    Number.isSafeInteger(rule.property_id) &&
                    rule.property_id >= 0 &&
                    (rule.field === undefined || typeof rule.field === 'string') &&
                    (rule.id === undefined || typeof rule.id === 'string') &&
                    storedOperators.includes(rule.operator) &&
                    typeof rule.value === 'string',
            ),
        };
    } catch {
        return emptyCollectionFilters;
    }
}

export function writeCollectionFilters(
    storage: Pick<Storage, 'setItem'>,
    key: string,
    filters: CollectionFilters,
): void {
    try {
        storage.setItem(key, JSON.stringify(filters));
    } catch {
        /* Keep filters for this visit. */
    }
}

const textTypes: PropertyType[] = ['text', 'email', 'url', 'location', 'bible_reference'];
const numericTypes: PropertyType[] = ['number', 'rating', 'duration', 'word_count', 'reading_time'];
const dateTypes: PropertyType[] = ['date', 'created_time', 'last_edited_time'];
const optionTypes: PropertyType[] = ['select', 'status', 'multi_select', 'person'];

export function isSelection(operator: FilterOperator) {
    return operator === 'any_of' || operator === 'none_of' || operator === 'all_of';
}

export function selectionOperators(property: CollectionProperty): FilterOperator[] {
    if (!['catalog', 'tags', 'multi_select', 'relation'].includes(property.type)) return [];
    const result: FilterOperator[] = ['any_of', 'none_of'];
    if (
        property.type === 'tags' ||
        property.type === 'multi_select' ||
        (property.type === 'catalog' && property.configuration?.multiple)
    )
        result.push('all_of');
    return result;
}

export function availableOperators(property: CollectionProperty, current?: FilterOperator): FilterOperator[] {
    const selection = selectionOperators(property);
    const legacy = filterOperators(property.type);
    if (!selection.length) return legacy;
    if (current && !['empty', 'not_empty'].includes(current) && legacy.includes(current)) selection.push(current);
    return [...selection, 'empty', 'not_empty'];
}

export function filterOperators(type: PropertyType): FilterOperator[] {
    if (type === 'formula')
        return ['contains', 'not_contains', 'is', 'is_not', 'gt', 'gte', 'lt', 'lte', 'empty', 'not_empty'];
    if (type === 'catalog' || textTypes.includes(type) || type === 'relation' || type === 'historical_date')
        return ['contains', 'not_contains', 'is', 'is_not', 'empty', 'not_empty'];
    if (numericTypes.includes(type) || dateTypes.includes(type))
        return ['is', 'is_not', 'gt', 'gte', 'lt', 'lte', 'empty', 'not_empty'];
    if (optionTypes.includes(type) || type === 'boolean') return ['is', 'is_not', 'empty', 'not_empty'];
    return ['empty', 'not_empty'];
}

function textValue(value: string | null, type: PropertyType): string | null {
    if (!value) return null;
    if (type !== 'bible_reference') return value;
    try {
        const parsed = JSON.parse(value);
        return typeof parsed?.label === 'string' ? parsed.label : null;
    } catch {
        return null;
    }
}

export type TagMap = Record<number, { tag_id: number; kind: string; orphan: boolean }[]>;

function values(
    entry: CollectionEntry,
    property: CollectionProperty,
    byId: boolean,
    tags?: TagMap,
): (string | number)[] {
    if (property.id === 0) return entry.title ? [entry.title] : [];
    if (computedPropertyTypes.includes(property.type)) {
        const value = computedPropertyValue(entry, property.type);
        if (value == null) return [];
        if (typeof value !== 'string') return [value];
        const date = new Date(value);
        if (Number.isNaN(date.getTime())) return [];
        const localDate = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
        return [localDate];
    }
    if (property.type === 'tags')
        return tags
            ? (tags[entry.id] ?? []).filter((l) => l.kind === 'article' && !l.orphan).map((l) => String(l.tag_id))
            : (entry.tag_ids ?? []).map(String);
    if (property.type === 'relation' && byId)
        return entry.outgoing_relations
            .filter((r) => r.property_id === property.id && r.target_article)
            .map((r) => String(r.target_article_id));
    if (property.type === 'relation')
        return entry.outgoing_relations
            .filter((item) => item.property_id === property.id && item.target_article)
            .flatMap((item) => (item.target_article?.title ? [item.target_article.title] : [de.unnamed, en.unnamed]));
    if (property.type === 'formula') {
        const result = entry.formula_results?.[property.id];
        if (!result || result.error || result.value == null || String(result.value).trim() === '') return [];
        return [typeof result.value === 'boolean' ? String(result.value) : result.value];
    }
    const stored = entry.property_values.find((item) => item.property_id === property.id);
    if (!stored) return [];
    if (['select', 'status', 'multi_select'].includes(property.type))
        return stored.options.map((option) => String(option.id));
    if (property.type === 'person') return stored.value_user_id == null ? [] : [String(stored.value_user_id)];
    if (property.type === 'boolean')
        return stored.value_boolean == null ? [] : [stored.value_boolean ? 'true' : 'false'];
    if (numericTypes.includes(property.type)) {
        if (stored.value_number == null || String(stored.value_number).trim() === '') return [];
        const number = Number(stored.value_number);
        return Number.isFinite(number) ? [number] : [];
    }
    if (property.type === 'date') return stored.value_date ? [stored.value_date.slice(0, 10)] : [];
    // Keep saved text searches valid when the user changes language.
    if (property.type === 'historical_date') {
        return [de, en]
            .map((labels) =>
                formatHistoricalDate(stored.value_text, labels, (date) => labels.approx.replace('{{date}}', date)),
            )
            .filter(Boolean);
    }
    if (property.type === 'catalog' && stored.value_text) {
        return byId ? catalogIds(stored.value_text) : catalogNames(property.catalog, stored.value_text);
    }
    const text = textValue(stored.value_text, property.type);
    return text ? [text] : [];
}

function matches(actual: (string | number)[], property: CollectionProperty, rule: CollectionFilterRule): boolean {
    if (rule.operator === 'empty') return actual.length === 0;
    if (rule.operator === 'not_empty') return actual.length > 0;
    if (!actual.length) return false;
    const numeric =
        numericTypes.includes(property.type) ||
        (property.type === 'formula' &&
            (typeof actual[0] === 'number' || ['gt', 'gte', 'lt', 'lte'].includes(rule.operator)));
    const expected = numeric ? Number(rule.value) : rule.value.toLocaleLowerCase();
    if (numeric && (rule.value.trim() === '' || typeof expected !== 'number' || !Number.isFinite(expected)))
        return false;
    const comparable = actual.map((item) => (typeof item === 'string' ? item.toLocaleLowerCase() : item));
    switch (rule.operator) {
        case 'is':
            return comparable.some((item) => item === expected);
        case 'is_not':
            return comparable.every((item) => item !== expected);
        case 'contains':
            return comparable.some((item) => String(item).includes(String(expected)));
        case 'not_contains':
            return comparable.every((item) => !String(item).includes(String(expected)));
        case 'gt':
            return comparable.some((item) => item > expected);
        case 'gte':
            return comparable.some((item) => item >= expected);
        case 'lt':
            return comparable.some((item) => item < expected);
        case 'lte':
            return comparable.some((item) => item <= expected);
        default:
            return false;
    }
}

export function filterCollectionEntries(
    entries: CollectionEntry[],
    properties: CollectionProperty[],
    filters: CollectionFilters,
    tags?: TagMap,
): CollectionEntry[] {
    if (!filters.rules.length) return entries;
    const evaluate = collectionMatcher(properties, filters, tags);
    return entries.filter((entry) => evaluate(entry) !== null);
}

export function filterByProperties<T>(
    entries: T[],
    properties: CollectionProperty[],
    filters: CollectionFilters,
    readValues: (entry: T, property: CollectionProperty, rule: CollectionFilterRule) => (string | number)[],
): T[] {
    const fields = [{ id: 0, name: '', type: 'text' as const, options: [] }, ...properties];
    const valid = filters.rules.flatMap((rule) => {
        const property = fields.find((item) => item.id === rule.property_id);
        return property &&
            filterOperators(property.type).includes(rule.operator) &&
            (['empty', 'not_empty'].includes(rule.operator) || rule.value.trim())
            ? [{ property, rule }]
            : [];
    });
    if (!valid.length) return entries;
    return entries.filter((entry) =>
        filters.combinator === 'or'
            ? valid.some(({ property, rule }) => matches(readValues(entry, property, rule), property, rule))
            : valid.every(({ property, rule }) => matches(readValues(entry, property, rule), property, rule)),
    );
}

export function filterFields(properties: CollectionProperty[]) {
    return properties.flatMap((p): (CollectionProperty & { nested?: RepeaterField })[] => [
        p,
        ...(p.type === 'repeater' ? (p.configuration?.fields ?? []) : []).map((nested) => ({
            id: p.id,
            name: `${p.name} › ${nested.label}`,
            type: nested.type,
            options: [],
            catalog: nested.catalog,
            nested,
        })),
    ]);
}

function rowValues(field: RepeaterField, row: RepeaterRow, byId: boolean) {
    const value = fieldValue(field, row);
    if (value == null || value === '') return [];
    if (field.type === 'catalog') return byId ? catalogIds(String(value)) : catalogNames(field.catalog, String(value));
    if (field.type === 'number') return [Number(value)];
    return [typeof value === 'boolean' ? String(value) : value];
}

// A null result excludes the entry. Only constrained repeaters have a row subset.
export function collectionMatcher(properties: CollectionProperty[], filters: CollectionFilters, tags?: TagMap) {
    const fields = filterFields([{ id: 0, name: '', type: 'text', options: [] }, ...properties]);
    const direct: ((entry: CollectionEntry) => boolean)[] = [];
    const groups = new Map<number, ((row: RepeaterRow) => boolean)[]>();
    const any = filters.combinator === 'or';
    for (const rule of filters.rules) {
        const p = fields.find((f) => f.id === rule.property_id && f.nested?.key === rule.field);
        if (
            !p ||
            !availableOperators(p, rule.operator).includes(rule.operator) ||
            (!['empty', 'not_empty'].includes(rule.operator) && !rule.value.trim())
        )
            continue;
        const byId = isSelection(rule.operator);
        const selected = byId ? new Set(catalogIds(rule.value)) : null;
        if (selected?.size === 0) continue;
        function test(actual: (string | number)[]) {
            if (!selected) return matches(actual, property, rule);
            if (!actual.length) return false;
            if (rule.operator === 'all_of') return Array.from(selected).every((id) => actual.includes(id));
            const hit = actual.some((id) => selected.has(String(id)));
            return rule.operator === 'none_of' ? !hit : hit;
        }
        const property = p;
        const field = p.nested;
        if (!field) {
            direct.push(
                (entry) => !(p.type === 'tags' && tags && !tags[entry.id]) && test(values(entry, p, byId, tags)),
            );
            continue;
        }
        const tests = groups.get(p.id) ?? [];
        tests.push((row) => test(rowValues(field, row, byId)));
        groups.set(p.id, tests);
    }
    return (entry: CollectionEntry) => {
        let hit = any ? direct.some((test) => test(entry)) : direct.every((test) => test(entry));
        if (!any && !hit) return null;
        const subsets = new Map<number, RepeaterRow[]>();
        for (const [id, tests] of groups) {
            const rows = readRows(entry.property_values.find((v) => v.property_id === id)?.value_text).filter((row) =>
                any ? tests.some((test) => test(row)) : tests.every((test) => test(row)),
            );
            if (!any && !rows.length) return null;
            if (rows.length) hit = true;
            subsets.set(id, rows);
        }
        return hit || (!groups.size && !direct.length) ? subsets : null;
    };
}

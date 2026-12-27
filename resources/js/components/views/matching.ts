import { catalogIds } from '../catalogs/catalog.ts';
import {
    type CollectionFilters,
    collectionMatcher,
    emptyCollectionFilters,
    filterFields,
} from './collectionFilters.ts';
import { type RepeaterRow, readRows } from './table/repeater.ts';
import type { CollectionEntry, CollectionProperty } from './table/types';

export type Path = { property_id: number; field?: string };
export type Matching = {
    catalog: string;
    fields: Path[];
    source: number | null;
    stock: Path[];
    filters: CollectionFilters;
};
export type MatchingView = {
    user: number;
    view: { id: number; settings?: { matching?: Matching } | null };
    sources: { id: number; name: string; catalogs: string[] }[];
};
export type Personal = { added: string[]; excluded: string[]; maxMissing: 0 | 1 | 2 | null };
export function catalogFields(properties: CollectionProperty[]) {
    return filterFields(properties).flatMap((p) => {
        const catalog = p.nested?.catalog_id ?? p.configuration?.catalog_id;
        return p.type === 'catalog' && catalog
            ? [{ catalog, label: p.name, path: { property_id: p.id, field: p.nested?.key } }]
            : [];
    });
}
export function automaticMatching(fields: ReturnType<typeof catalogFields>): Matching | undefined {
    if (fields.length !== 1) return undefined;
    const [{ catalog, path }] = fields;
    return { catalog, fields: [path], source: null, stock: [], filters: emptyCollectionFilters };
}
export function samePath(a: Path, b: Path) {
    return a.property_id === b.property_id && a.field === b.field;
}
export function references(entry: CollectionEntry, paths: Path[], rows = new Map<number, RepeaterRow[]>()) {
    const ids = new Set<string>();
    for (const { property_id, field } of paths) {
        const text = entry.property_values.find((v) => v.property_id === property_id)?.value_text;
        if (!field) {
            for (const id of catalogIds(text)) ids.add(id);
            continue;
        }
        const subset = rows.get(property_id) ?? readRows(text);
        rows.set(property_id, subset);
        for (const row of subset) {
            const value = row[field];
            if (typeof value === 'string') for (const id of catalogIds(value)) ids.add(id);
        }
    }
    return ids;
}
export function inventory(entries: CollectionEntry[], properties: CollectionProperty[], config: Matching) {
    const evaluate = collectionMatcher(properties, config.filters);
    const result = new Set<string>();
    for (const entry of entries) {
        const rows = evaluate(entry);
        if (rows) for (const id of references(entry, config.stock, rows)) result.add(id);
    }
    return result;
}
export function available(stock: Set<string>, personal: Personal) {
    const ids = new Set([...stock, ...personal.added]);
    for (const id of personal.excluded) ids.delete(id);
    return ids;
}
export function rankMatches(
    entries: CollectionEntry[],
    fields: Path[],
    stock: Set<string>,
    maxMissing: 0 | 1 | 2 | null,
) {
    return entries
        .flatMap((entry) => {
            const needed = references(entry, fields);
            const missing = [...needed].filter((id) => !stock.has(id));
            const count = needed.size - missing.length;
            if (!count || (maxMissing !== null && missing.length > maxMissing)) return [];
            return [{ entry, missing, count, total: needed.size }];
        })
        .sort((a, b) => b.count * a.total - a.count * b.total);
}
export function readPreferences(data: unknown): Personal {
    const isList = (value: unknown): value is string[] =>
        Array.isArray(value) && value.every((id) => typeof id === 'string');
    if (
        data &&
        typeof data === 'object' &&
        'added' in data &&
        'excluded' in data &&
        isList(data.added) &&
        isList(data.excluded)
    ) {
        const limit = 'maxMissing' in data ? data.maxMissing : null;
        return {
            added: data.added,
            excluded: data.excluded,
            maxMissing: limit === 0 || limit === 1 || limit === 2 ? limit : null,
        };
    }
    return { added: [], excluded: [], maxMissing: null };
}
export function preferences(key: string): Personal {
    try {
        return readPreferences(JSON.parse(localStorage.getItem(key) ?? 'null'));
    } catch {
        return readPreferences(null);
    }
}

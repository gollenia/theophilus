import type { RepeaterField, RepeaterRow } from '../views/table/repeater';
import type { CollectionProperty } from '../views/table/types';

export type Field = {
    key: string;
    label: string;
    type: 'number' | 'text' | 'boolean' | 'select' | 'date';
    options?: string[];
    locked?: boolean;
    reference?: 'self';
};
export type CatalogItem = {
    code: string;
    name: string;
    icon?: string;
    image?: string;
    search?: string[];
    otherNames?: string[];
    deleted: boolean;
    disabled?: boolean;
    values: RepeaterRow;
};
export type ManagedItem = CatalogItem & {
    version?: string | null;
    names: Record<string, string>;
    local?: Record<string, string>;
};
export function duplicateEntry(item: ManagedItem, language: string, name: string) {
    return {
        names: { ...item.names, ...item.local, [language]: name },
        values: { ...item.values },
        icon: item.icon ?? '',
    };
}

export type Catalog = {
    lookup?: string;
    revision?: string;
    version?: string;
    importVersion?: string;
    code: string;
    name: string;
    provided: boolean;
    fields: Field[];
    items?: Record<string, CatalogItem>;
};
export type Catalogs = Record<string, Catalog>;

// A single ID stays compatible with existing cells. Catalog codes cannot start with '['.
export function catalogIds(stored?: string | null): string[] {
    if (!stored) return [];
    if (!stored.startsWith('[')) return [stored];
    try {
        const ids = JSON.parse(stored);
        return Array.isArray(ids) ? ids.filter((id): id is string => typeof id === 'string') : [];
    } catch {
        return [];
    }
}

export function catalogNames(catalog: Catalog | undefined, stored?: string | null) {
    return catalogIds(stored).map((id) => catalog?.items?.[id]?.name ?? id);
}

export function catalogDisplayValue(field: Field, value: RepeaterRow[string], items?: Catalog['items']) {
    if (field.reference !== 'self' || typeof value !== 'string') return value;
    return items?.[value]?.name ?? value;
}

export function inputs(fields: RepeaterField[], catalogs?: Catalogs): RepeaterField[] {
    return fields.flatMap((f) => {
        if (f.type !== 'catalog') return [f];
        const catalog = f.catalog ?? catalogs?.[f.catalog_id ?? ''];
        return (catalog?.fields ?? [])
            .filter((col) => col.type === 'number')
            .map((col) => ({
                type: 'number' as const,
                key: inputKey(f.key, col.key),
                label: `${f.label} › ${col.label}`,
            }));
    });
}
function inputKey(source: string, field: string) {
    return `_cat_${source.length}_${source}_${field}`;
}
export function enrichRow(row: RepeaterRow, fields?: RepeaterField[]) {
    if (!fields?.some((f) => f.type === 'catalog')) return row;
    const values = { ...row };
    for (const f of fields) {
        if (!f.catalog) continue;
        const entry = f.catalog.items?.[String(row[f.key] ?? '')];
        for (const col of f.catalog.fields)
            if (col.type === 'number') values[inputKey(f.key, col.key)] = entry?.values[col.key] ?? null;
    }
    return values;
}
export function bindCatalogs(properties: CollectionProperty[], catalogs: Catalogs = {}) {
    return properties.map((p): CollectionProperty => {
        const config = p.configuration;
        if (config?.catalog_id) return { ...p, catalog: catalogs[config.catalog_id] };
        if (!config?.fields?.some((field) => field.catalog_id)) return p;
        const sources = config.fields
            .filter((f) => f.catalog_id)
            .map((f) => ({ ...f, catalog: catalogs[f.catalog_id ?? ''] }));
        return {
            ...p,
            configuration: {
                ...config,
                fields: config.fields.map((f) =>
                    f.type === 'formula' ? { ...f, sources } : (sources.find((s) => s.key === f.key) ?? f),
                ),
            },
        };
    });
}

import { useEffect, useMemo, useSyncExternalStore } from 'react';
import { readRows } from '../views/table/repeater';
import type { CollectionEntry, CollectionProperty } from '../views/table/types';
import { type Catalog, type Catalogs, catalogIds } from './catalog';
import { cacheKey, load, resolved, snapshot, subscribe } from './catalogIndex';

export function useCatalogIndex(source: Catalog | undefined, active: boolean, missingSelection = false) {
    const state = useSyncExternalStore(subscribe, snapshot);
    const catalog = useMemo(() => source && resolved(source, state), [source, state]);
    const key = source && cacheKey(source);
    useEffect(() => {
        if ((active || missingSelection) && source) void load(source);
    }, [active, missingSelection, source]);
    const failed = !!key && catalog === source && state.get(key) === 'failed';
    return { catalog, waiting: active && !!key && catalog === source, failed };
}

const empty: Catalogs = {};
export function useCachedCatalogs(catalogs: Catalogs = empty) {
    const state = useSyncExternalStore(subscribe, snapshot);
    return useMemo(
        () => Object.fromEntries(Object.entries(catalogs).map(([key, catalog]) => [key, resolved(catalog, state)])),
        [catalogs, state],
    );
}

// A partial row refresh can introduce IDs outside the original page selection.
export function usePageCatalogs(catalogs: Catalogs, properties: CollectionProperty[], entries: CollectionEntry[]) {
    useEffect(() => {
        const fields = new Map(
            properties
                .filter((p) => p.configuration?.catalog_id || p.configuration?.fields?.some((f) => f.catalog_id))
                .map((p) => [p.id, p.configuration]),
        );
        if (!fields.size) return;
        function check(code: string, id: unknown) {
            const catalog = catalogs[code];
            if (catalog?.lookup && typeof id === 'string' && id && !catalog.items?.[id]) void load(catalog);
        }
        for (const entry of entries)
            for (const value of entry.property_values) {
                const config = fields.get(value.property_id);
                if (!config || !value.value_text) continue;
                if (config.catalog_id) {
                    for (const id of catalogIds(value.value_text)) check(config.catalog_id, id);
                } else if (config.fields) {
                    for (const row of readRows(value.value_text))
                        for (const field of config.fields)
                            if (field.catalog_id) check(field.catalog_id, row[field.key]);
                }
            }
    }, [entries, properties, catalogs]);
    return useCachedCatalogs(catalogs);
}

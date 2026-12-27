import { useEffect, useMemo, useState } from 'react';
import { useTags } from '../tags/tags';
import {
    type CollectionFilters,
    emptyCollectionFilters,
    filterCollectionEntries,
    readCollectionFilters,
    writeCollectionFilters,
} from './collectionFilters';
import type { CollectionEntry, CollectionProperty } from './table/types';

export function useCollectionFilters(storageKey: string): [CollectionFilters, (filters: CollectionFilters) => void] {
    function read() {
        try {
            return readCollectionFilters(window.localStorage, storageKey);
        } catch {
            return emptyCollectionFilters;
        }
    }
    const [state, setState] = useState(() => ({ storageKey, filters: read() }));
    if (state.storageKey !== storageKey) setState({ storageKey, filters: read() });
    function update(next: CollectionFilters) {
        setState({ storageKey, filters: next });
        try {
            writeCollectionFilters(window.localStorage, storageKey, next);
        } catch {
            /* Keep filters for this visit. */
        }
    }
    return [state.filters, update];
}

export function useFilteredEntries(
    entries: CollectionEntry[],
    properties: CollectionProperty[],
    filters?: CollectionFilters,
) {
    const store = useTags();
    const needsTags = filters?.rules.some((rule) =>
        properties.some((p) => p.id === rule.property_id && p.type === 'tags'),
    );
    const load = needsTags ? store?.load : undefined;
    const tags = needsTags ? store?.map : undefined;
    useEffect(() => {
        if (load) for (const entry of entries) load(entry.id);
    }, [entries, load]);
    return useMemo(
        () => (filters ? filterCollectionEntries(entries, properties, filters, tags) : entries),
        [entries, properties, filters, tags],
    );
}

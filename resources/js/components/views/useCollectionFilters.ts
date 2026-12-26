import { useState } from 'react';
import {
    type CollectionFilters,
    emptyCollectionFilters,
    readCollectionFilters,
    writeCollectionFilters,
} from './collectionFilters';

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

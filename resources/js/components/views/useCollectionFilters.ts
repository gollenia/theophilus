import { useState } from 'react';
import {
    type CollectionFilters,
    emptyCollectionFilters,
    readCollectionFilters,
    writeCollectionFilters,
} from './collectionFilters';

export function useCollectionFilters(storageKey: string): [CollectionFilters, (filters: CollectionFilters) => void] {
    const [filters, setFilters] = useState<CollectionFilters>(() => {
        try {
            return readCollectionFilters(window.localStorage, storageKey);
        } catch {
            return emptyCollectionFilters;
        }
    });
    function update(next: CollectionFilters) {
        setFilters(next);
        try {
            writeCollectionFilters(window.localStorage, storageKey, next);
        } catch {
            /* Keep filters for this visit. */
        }
    }
    return [filters, update];
}

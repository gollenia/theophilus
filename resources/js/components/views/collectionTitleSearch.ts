import type { CollectionEntry } from './table/types';

export function filterEntriesByTitle(entries: CollectionEntry[], query: string): CollectionEntry[] {
    const search = query.trim().toLocaleLowerCase();
    if (!search) return entries;

    return entries.filter((entry) => (entry.title || 'Unbenannt').toLocaleLowerCase().includes(search));
}

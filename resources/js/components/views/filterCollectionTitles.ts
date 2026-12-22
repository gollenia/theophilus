import de from '../../locales/de/collections.json' with { type: 'json' };
export function filterEntriesByTitle<T extends { title: string }>(
    entries: T[],
    query: string,
    unnamed = de.unnamed,
): T[] {
    const search = query.trim().toLocaleLowerCase();
    if (!search) return entries;

    return entries.filter((entry) => (entry.title || unnamed).toLocaleLowerCase().includes(search));
}

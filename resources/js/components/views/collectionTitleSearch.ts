export function filterEntriesByTitle<T extends { title: string }>(entries: T[], query: string): T[] {
    const search = query.trim().toLocaleLowerCase();
    if (!search) return entries;

    return entries.filter((entry) => (entry.title || 'Unbenannt').toLocaleLowerCase().includes(search));
}

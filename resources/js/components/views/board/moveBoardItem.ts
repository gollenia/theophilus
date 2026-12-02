export function moveBoardItem<T>(
    columns: Record<string, T[]>,
    source: string,
    target: string,
    from: number,
    to: number,
): Record<string, T[]> | null {
    if (!columns[source] || !columns[target] || from < 0 || from >= columns[source].length || to < 0) return null;
    const next = { ...columns, [source]: [...columns[source]] };
    if (source !== target) next[target] = [...columns[target]];
    const [item] = next[source].splice(from, 1);
    next[target].splice(Math.min(to, next[target].length), 0, item);
    return next;
}

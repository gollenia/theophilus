// Serialize edits to the same cell until its partial reload catches up. The cell
// endpoint increments the revision once for each successful write.
export function createCellWrites() {
    const pending = new Map<string, Promise<unknown>>();
    const confirmed = new Map<string, number>();
    return {
        async save<T>(key: string, revision: number, write: (revision: number) => Promise<T>): Promise<T> {
            const previous = pending.get(key);
            const operation = (async () => {
                if (previous) await previous;
                const current = Math.max(confirmed.get(key) ?? 0, revision);
                const result = await write(current);
                confirmed.set(key, current + 1);
                return result;
            })();
            pending.set(key, operation);
            try {
                return await operation;
            } finally {
                if (pending.get(key) === operation) pending.delete(key);
            }
        },
        refreshed() {
            confirmed.clear();
        },
    };
}

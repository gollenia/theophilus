type Entry<T> = { value?: T; expiresAt: number; pending?: Promise<T> };

export function createRequestCache<T>(maxAgeMs: number, now: () => number = Date.now, capacity = 64) {
    const entries = new Map<string, Entry<T>>();

    return {
        read(key: string): T | undefined {
            return entries.get(key)?.value;
        },
        load(key: string, fetchValue: () => Promise<T>): Promise<T> {
            const entry = entries.get(key);
            if (entry?.value !== undefined && entry.expiresAt > now()) return Promise.resolve(entry.value);
            if (entry?.pending) return entry.pending;
            const next: Entry<T> = { value: entry?.value, expiresAt: entry?.expiresAt ?? 0 };
            const pending = Promise.resolve()
                .then(fetchValue)
                .then((value) => {
                    if (entries.get(key) === next) {
                        next.value = value;
                        next.expiresAt = now() + maxAgeMs;
                    }
                    return value;
                })
                .finally(() => {
                    if (entries.get(key) === next) delete next.pending;
                });
            next.pending = pending;
            entries.set(key, next);
            if (entries.size > capacity) entries.delete(entries.keys().next().value as string);
            return pending;
        },
        clear(): void {
            entries.clear();
        },
    };
}

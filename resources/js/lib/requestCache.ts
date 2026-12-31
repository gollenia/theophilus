type Pending<T> = { promise: Promise<T>; controller: AbortController; users: number };
type Entry<T> = { value?: T; expiresAt: number; pending?: Pending<T> };

export function createRequestCache<T>(maxAgeMs: number, now: () => number = Date.now, capacity = 64) {
    const entries = new Map<string, Entry<T>>();

    return {
        read(key: string): T | undefined {
            return entries.get(key)?.value;
        },
        load(key: string, fetchValue: (signal: AbortSignal) => Promise<T>, consumer?: AbortSignal): Promise<T> {
            if (consumer?.aborted) return Promise.reject(consumer.reason);
            const entry = entries.get(key) ?? { expiresAt: 0 };
            if (entry.value !== undefined && entry.expiresAt > now()) return Promise.resolve(entry.value);
            if (!entry.pending) {
                const controller = new AbortController();
                const promise = Promise.resolve()
                    .then(() => {
                        controller.signal.throwIfAborted();
                        return fetchValue(controller.signal);
                    })
                    .then((value) => {
                        if (!controller.signal.aborted) {
                            entry.value = value;
                            entry.expiresAt = now() + maxAgeMs;
                        }
                        return value;
                    })
                    .finally(() => {
                        if (entry.pending?.controller === controller) delete entry.pending;
                    });
                entry.pending = { promise, controller, users: 0 };
                entries.set(key, entry);
                if (entries.size > capacity) entries.delete(entries.keys().next().value as string);
            }
            const pending = entry.pending;
            pending.users++;
            if (!consumer) return pending.promise;
            return new Promise<T>((resolve, reject) => {
                const cancel = () => {
                    if (--pending.users === 0 && entry.pending === pending) {
                        delete entry.pending;
                        pending.controller.abort();
                    }
                    reject(consumer.reason);
                };
                consumer.addEventListener('abort', cancel, { once: true });
                pending.promise.then(resolve, reject).finally(() => consumer.removeEventListener('abort', cancel));
            });
        },
        clear(): void {
            for (const entry of entries.values()) entry.pending?.controller.abort();
            entries.clear();
        },
    };
}

import { backgroundSignal } from '../../lib/backgroundSignal.ts';

type Snapshot<T> = { key: string; data: T | null; error: boolean };
type Listener<T> = (snapshot: Snapshot<T>) => void;

export function createChartSources<T>(now = Date.now) {
    const sources = new Map<string, { subscribe: (listener: Listener<T>) => () => void }>();
    return function subscribe(
        key: string,
        load: (signal: AbortSignal) => Promise<T>,
        watch: (refresh: (force: boolean) => void) => () => void,
        listener: Listener<T>,
    ) {
        const existing = sources.get(key);
        if (existing) return existing.subscribe(listener);
        const listeners = new Set<Listener<T>>();
        let snapshot: Snapshot<T> = { key, data: null, error: false };
        let expires = 0;
        let pending: AbortController | undefined;
        let dirty = false;
        async function refresh(force: boolean) {
            if (!listeners.size) return;
            if (pending) {
                dirty ||= force;
                return;
            }
            if (!force && now() < expires) return;
            const request = new AbortController();
            pending = request;
            try {
                const data = await load(backgroundSignal(request.signal));
                snapshot = { key, data, error: false };
                expires = now() + 60000;
            } catch {
                expires = 0;
                snapshot = { key, data: null, error: true };
            } finally {
                pending = undefined;
            }
            if (request.signal.aborted) return;
            if (dirty) {
                dirty = false;
                void refresh(true);
            } else {
                for (const publish of listeners) publish(snapshot);
            }
        }
        const stop = watch(refresh);
        const source = {
            subscribe(publish: Listener<T>) {
                listeners.add(publish);
                publish(snapshot);
                void refresh(false);
                return () => {
                    if (!listeners.delete(publish) || listeners.size) return;
                    sources.delete(key);
                    pending?.abort();
                    stop();
                };
            },
        };
        sources.set(key, source);
        return source.subscribe(listener);
    };
}

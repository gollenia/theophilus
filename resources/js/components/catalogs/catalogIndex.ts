import { backgroundSignal } from '../../lib/backgroundSignal.ts';
import type { Catalog, ManagedItem } from './catalog';
import { type CatalogIndex, catalogStorage, maxIndexes } from './catalogStorage.ts';

type State = Map<string, CatalogIndex | 'failed'>;
let indexes: State = new Map();
let current = new WeakMap<Catalog, CatalogIndex>();
const pending = new Map<string, Promise<CatalogIndex | undefined>>();
const listeners = new Set<() => void>();
let userId: number | null | undefined;
let generation = 0;

export function subscribe(listener: () => void) {
    listeners.add(listener);
    return () => {
        listeners.delete(listener);
    };
}

export function snapshot() {
    return indexes;
}

export function setCatalogUser(next: number | null) {
    if (next === userId) return;
    const previous = userId;
    generation++;
    userId = next;
    indexes = new Map();
    current = new WeakMap();
    pending.clear();
    for (const listener of listeners) listener();
    if (next === null || previous != null) void catalogStorage.clear();
}

export function cacheKey(catalog: Catalog) {
    return catalog.lookup && catalog.revision ? JSON.stringify([userId, catalog.lookup, catalog.revision]) : '';
}

function publish(key: string, value: CatalogIndex | 'failed') {
    indexes = new Map(indexes);
    indexes.set(key, value);
    if (indexes.size > maxIndexes) indexes.delete(indexes.keys().next().value as string);
    for (const listener of listeners) listener();
}

type Payload = Partial<CatalogIndex> & {
    userId?: number;
    details?: Pick<ManagedItem, 'code' | 'names' | 'local' | 'version'>[];
};

async function fetchIndex(url: string, manage: boolean, base?: CatalogIndex): Promise<CatalogIndex> {
    if (manage) {
        const params = new URLSearchParams({ manage: '1' });
        if (base) params.set('base', base.revision);
        url += `?${params}`;
    }
    const response = await fetch(url, {
        signal: backgroundSignal(),
        headers: { Accept: 'application/json' },
        cache: 'no-store',
    });
    if (!response.ok) throw new Error(String(response.status));
    const { userId: owner, revision, items, managed, details }: Payload = await response.json();
    if (!revision || owner !== userId) throw new Error('Invalid catalog response');
    if (!manage && items) return { revision, items };
    if (details && base?.revision === revision) {
        const rows = details.map((detail) => ({ ...base.items[detail.code], ...detail }));
        return { revision, items: base.items, managed: rows };
    }
    if (!managed) throw new Error('Missing catalog details');
    const lookup = Object.fromEntries(managed.map(({ names, local, version, ...item }) => [item.code, item]));
    return { revision, items: lookup, managed };
}

async function retrieve(catalog: Catalog, key: string, manage: boolean, epoch: number) {
    let cached = indexes.get(key);
    if ((!cached || cached === 'failed') && userId != null) {
        const stored = await catalogStorage.read(key);
        if (stored?.revision === catalog.revision && stored?.items) cached = stored;
    }
    if (epoch !== generation) return;
    const base = cached && cached !== 'failed' ? cached : undefined;
    if (base && (!manage || base.managed)) {
        publish(key, base);
        return base;
    }
    if (!catalog.lookup) return;
    const index = await fetchIndex(catalog.lookup, manage, base);
    if (epoch !== generation) return;
    const actualKey = cacheKey({ ...catalog, revision: index.revision });
    if (index.revision !== catalog.revision) current.set(catalog, index);
    publish(actualKey, index);
    if (userId != null) void catalogStorage.write(actualKey, index, () => epoch === generation);
    return index;
}

export async function load(catalog: Catalog, manage = false): Promise<CatalogIndex | undefined> {
    const key = cacheKey(catalog);
    if (!key || !catalog.lookup || userId === null) return;
    const cached = current.get(catalog) ?? indexes.get(key);
    if (cached && cached !== 'failed' && (!manage || cached.managed)) return cached;
    const epoch = generation;
    const running = pending.get(key);
    if (running) {
        const index = await running;
        if (epoch !== generation) return;
        if (!index) {
            if (!manage && indexes.get(key) !== 'failed') return load(catalog);
            return;
        }
        if (index.revision !== catalog.revision) current.set(catalog, index);
        if (manage && !index.managed) return load(catalog, true);
        return index;
    }
    const task = retrieve(catalog, key, manage, epoch)
        .catch(() => {
            if (epoch === generation && !manage) publish(key, 'failed');
            return undefined;
        })
        .finally(() => {
            if (epoch === generation) pending.delete(key);
        });
    pending.set(key, task);
    return task;
}

export function resolved(catalog: Catalog, state: State) {
    const index = current.get(catalog) ?? state.get(cacheKey(catalog));
    return index && index !== 'failed' ? { ...catalog, items: index.items } : catalog;
}

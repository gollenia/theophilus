import type { Catalog, ManagedItem } from './catalog';

export type CatalogIndex = {
    revision: string;
    items: NonNullable<Catalog['items']>;
    managed?: ManagedItem[];
};

const storeName = 'catalogs';
export const maxIndexes = 12;

// A blocked upgrade, private mode or a full disk must never prevent an online lookup.
async function transaction<T>(
    mode: IDBTransactionMode,
    run: (store: IDBObjectStore) => IDBRequest<T> | undefined,
): Promise<T | undefined> {
    return new Promise<T | undefined>((resolve) => {
        if (typeof indexedDB === 'undefined') return resolve(undefined);
        let expired = false;
        const timer = setTimeout(() => {
            expired = true;
            resolve(undefined);
        }, 1500);
        const finish = (result?: T) => {
            clearTimeout(timer);
            resolve(result);
        };
        const open = indexedDB.open('theophilus-catalogs', 1);
        open.onupgradeneeded = () => {
            const store = open.result.createObjectStore(storeName);
            store.createIndex('saved', 'saved');
        };
        open.onerror = () => finish();
        open.onsuccess = () => {
            const db = open.result;
            try {
                if (expired) return;
                const tx = db.transaction(storeName, mode);
                tx.onabort = () => finish();
                const request = run(tx.objectStore(storeName));
                tx.oncomplete = () => finish(request?.result);
            } catch {
                finish();
            } finally {
                db.close();
            }
        };
    }).catch(() => undefined);
}

export const catalogStorage = {
    async read(key: string): Promise<CatalogIndex | undefined> {
        const record = await transaction('readonly', (store) => store.get(key));
        return record?.index;
    },
    async write(key: string, index: CatalogIndex, valid: () => boolean) {
        await transaction('readwrite', (store) => {
            if (!valid()) return;
            // Keep a complete management snapshot if a second tab finishes a picker lookup later.
            const previous = store.get(key);
            previous.onsuccess = () => {
                if (!valid() || (previous.result?.index?.managed && !index.managed)) return;
                store.put({ saved: Date.now(), index }, key);
                const keys = store.index('saved').getAllKeys();
                keys.onsuccess = () => {
                    for (const old of keys.result.slice(0, -maxIndexes)) store.delete(old);
                };
            };
            return previous;
        });
    },
    async clear() {
        await transaction('readwrite', (store) => store.clear());
    },
};

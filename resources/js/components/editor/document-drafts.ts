import type { Value } from 'platejs';

export type DocumentDraft = {
    id: string;
    userId: number;
    workspaceId: number;
    articleId: number;
    baseVersion: number;
    revision: number;
    updatedAt: number;
    content: Value;
};

export type DocumentDraftStore = {
    put: (draft: DocumentDraft) => Promise<void>;
    removeIfRevision: (id: string, revision: number) => Promise<boolean>;
    list: (userId: number, workspaceId: number, articleId: number) => Promise<DocumentDraft[]>;
};

export function canRestoreDocumentDraft(
    draft: DocumentDraft,
    currentVersion: number,
    hasPendingChanges: boolean,
): boolean {
    return draft.baseVersion === currentVersion && !hasPendingChanges;
}

function openDatabase(): Promise<IDBDatabase> {
    return new Promise((resolve, reject) => {
        const request = indexedDB.open('theophilus-document-drafts', 1);
        request.onupgradeneeded = () => {
            const store = request.result.createObjectStore('drafts', { keyPath: 'id' });
            store.createIndex('document', ['userId', 'workspaceId', 'articleId']);
        };
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
        request.onblocked = () => reject(new Error('Die lokale Entwurfsdatenbank ist blockiert.'));
    });
}

async function transaction<T>(
    mode: IDBTransactionMode,
    operation: (store: IDBObjectStore, setResult: (value: T) => void) => void,
): Promise<T> {
    const db = await openDatabase();
    return new Promise((resolve, reject) => {
        let result: T;
        const tx = db.transaction('drafts', mode);
        tx.oncomplete = () => {
            db.close();
            resolve(result);
        };
        tx.onabort = () => {
            db.close();
            reject(tx.error ?? new Error('Lokale Sicherung abgebrochen.'));
        };
        tx.onerror = () => {
            /* The transaction abort handler reports the error. */
        };
        try {
            operation(tx.objectStore('drafts'), (value) => {
                result = value;
            });
        } catch (error) {
            tx.abort();
            reject(error);
        }
    });
}

export const documentDraftStore: DocumentDraftStore = {
    put: (draft) =>
        transaction('readwrite', (store) => {
            store.put(draft);
        }),
    removeIfRevision: (id, revision) =>
        transaction('readwrite', (store, setResult) => {
            const request = store.get(id);
            request.onsuccess = () => {
                const current = request.result as DocumentDraft | undefined;
                const matches = current?.revision === revision;
                if (matches) store.delete(id);
                setResult(matches);
            };
        }),
    list: (userId, workspaceId, articleId) =>
        transaction('readonly', (store, setResult) => {
            const request = store.index('document').getAll(IDBKeyRange.only([userId, workspaceId, articleId]));
            request.onsuccess = () =>
                setResult((request.result as DocumentDraft[]).sort((a, b) => b.updatedAt - a.updatedAt));
        }),
};

/** Serializes writes and acknowledgements so a response cannot delete a newer edit. */
export function createDocumentDraftQueue(store: Pick<DocumentDraftStore, 'put' | 'removeIfRevision'>) {
    let pending = Promise.resolve();
    function enqueue<T>(operation: () => Promise<T>): Promise<T> {
        const result = pending.then(operation);
        pending = result.then(
            () => undefined,
            () => undefined,
        );
        return result;
    }
    return {
        put: (draft: DocumentDraft) => enqueue(() => store.put(draft)),
        confirm: (id: string, revision: number) => enqueue(() => store.removeIfRevision(id, revision)),
    };
}

import i18n from 'i18next';
import type { Value } from 'platejs';

export type DocumentDraft = {
    id: string;
    userId: number;
    workspaceId: number;
    articleId: number;
    baseVersion: number;
    layoutOnly?: boolean;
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
        request.onblocked = () => reject(new Error(i18n.t('editor:theLocalDraftDatabaseIsBlocked')));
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
            reject(tx.error ?? new Error(i18n.t('editor:draftAborted')));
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

// Compare document data, not its text export. A music block, image, mark or
// annotation can change without changing any of the visible text leaves.
function sameData(left: unknown, right: unknown): boolean {
    if (left === right) return true;
    if (!left || !right || typeof left !== 'object' || typeof right !== 'object') return false;
    if (Array.isArray(left)) {
        return (
            Array.isArray(right) && left.length === right.length && left.every((item, i) => sameData(item, right[i]))
        );
    }
    if (Array.isArray(right)) return false;
    const a = left as Record<string, unknown>;
    const b = right as Record<string, unknown>;
    const keys = Object.keys(a);
    return (
        keys.length === Object.keys(b).length && keys.every((key) => Object.hasOwn(b, key) && sameData(a[key], b[key]))
    );
}

// Only ordinary, unformatted paragraphs can be treated as whitespace.
// In particular, keep indentation in code, line breaks and spaces between words.
function plainParagraph(block: Value[number]): string | undefined {
    if (
        block.type !== 'p' ||
        block.children.length !== 1 ||
        Object.keys(block).some((key) => key !== 'id' && key !== 'type' && key !== 'children')
    )
        return;
    const leaf = block.children[0];
    if (typeof leaf.text !== 'string' || Object.keys(leaf).length !== 1) return;
    let start = 0;
    let end = leaf.text.length;
    while (start < end && leaf.text[start] === ' ') start++;
    while (end > start && leaf.text[end - 1] === ' ') end--;
    return leaf.text.slice(start, end);
}

export function sameStoredDocument(left: Value, right: Value): boolean {
    return sameData(left, right);
}

export function sameDocumentContent(left: Value, right: Value): boolean {
    if (left === right) return true;
    let i = 0;
    let j = 0;
    while (i < left.length || j < right.length) {
        const a = left[i];
        const b = right[j];
        if (a === b) {
            i++;
            j++;
            continue;
        }
        const textA = a && plainParagraph(a);
        const textB = b && plainParagraph(b);
        if (textA === '') {
            i++;
            continue;
        }
        if (textB === '') {
            j++;
            continue;
        }
        if (!a || !b) return false;
        if (textA !== undefined || textB !== undefined) {
            if (textA !== textB) return false;
        } else if (!sameData(a, b)) return false;
        i++;
        j++;
    }
    return true;
}

export function unmatchedDrafts(drafts: DocumentDraft[], confirmed: Value): DocumentDraft[] {
    const remaining = drafts.filter((draft) => !draft.layoutOnly && !sameDocumentContent(draft.content, confirmed));
    return remaining.length === drafts.length ? drafts : remaining;
}

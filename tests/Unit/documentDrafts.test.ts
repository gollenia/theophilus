import assert from 'node:assert/strict';
import test from 'node:test';
import {
    canRestoreDocumentDraft,
    createDocumentDraftQueue,
    type DocumentDraft,
} from '../../resources/js/components/editor/document-drafts.ts';

function draft(id: string, revision: number): DocumentDraft {
    return {
        id,
        revision,
        userId: 1,
        workspaceId: 2,
        articleId: 3,
        baseVersion: 1,
        updatedAt: revision,
        content: [{ type: 'p', children: [{ text: String(revision) }] }],
    };
}

function memoryStore() {
    const entries = new Map<string, DocumentDraft>();
    return {
        entries,
        async put(value: DocumentDraft) {
            entries.set(value.id, value);
        },
        async removeIfRevision(id: string, revision: number) {
            if (entries.get(id)?.revision !== revision) return false;
            return entries.delete(id);
        },
    };
}

test('acknowledging a save never removes a newer edit or another tab', async () => {
    const store = memoryStore();
    let releaseWrite: (() => void) | undefined;
    const waitForWrite = new Promise<void>((resolve) => {
        releaseWrite = resolve;
    });
    const queue = createDocumentDraftQueue({
        ...store,
        async put(value) {
            if (value.revision === 2) await waitForWrite;
            await store.put(value);
        },
    });
    await queue.put(draft('tab-a', 1));
    await store.put(draft('tab-b', 1));
    const newerWrite = queue.put(draft('tab-a', 2));
    const confirmation = queue.confirm('tab-a', 1);
    await Promise.resolve();
    assert.equal(store.entries.get('tab-a')?.revision, 1);
    releaseWrite?.();
    await newerWrite;
    assert.equal(await confirmation, false);
    assert.equal(store.entries.get('tab-a')?.revision, 2);
    assert.equal(store.entries.get('tab-b')?.revision, 1);
    assert.equal(await queue.confirm('tab-a', 2), true);
    assert.equal(store.entries.has('tab-a'), false);
    assert.equal(store.entries.has('tab-b'), true);
});

test('the queue continues after a storage failure', async () => {
    const store = memoryStore();
    let fail = true;
    const queue = createDocumentDraftQueue({
        ...store,
        async put(value) {
            if (fail) {
                fail = false;
                throw new Error('Storage unavailable');
            }
            await store.put(value);
        },
    });
    await assert.rejects(queue.put(draft('tab-a', 1)), /Storage unavailable/);
    await queue.put(draft('tab-a', 2));
    assert.equal(store.entries.get('tab-a')?.revision, 2);
});

test('a draft can only be restored over its unchanged server version without pending edits', () => {
    const savedDraft = draft('tab-a', 1);
    assert.equal(canRestoreDocumentDraft(savedDraft, 1, false), true);
    assert.equal(canRestoreDocumentDraft(savedDraft, 2, false), false);
    assert.equal(canRestoreDocumentDraft(savedDraft, 1, true), false);
});

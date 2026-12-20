import assert from 'node:assert/strict';
import test from 'node:test';
import {
    canRestoreDocumentDraft,
    createDocumentDraftQueue,
    type DocumentDraft,
    sameDocumentContent,
    sameStoredDocument,
    unmatchedDrafts,
} from '../../../resources/js/components/editor/document-drafts.ts';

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

const paragraph = (text: string, id = 'a') => ({ id, type: 'p', children: [{ text }] });

test('an editor-normalized copy of an MCP document is not a local change', () => {
    const saved = [paragraph('Mission in Europa'), paragraph('Zweiter Absatz', 'b')];
    const copy = [paragraph(' Mission in Europa ', 'new'), paragraph(''), paragraph('Zweiter Absatz', 'b'), paragraph(' ')];
    assert.equal(sameDocumentContent(saved, copy), true);
    assert.equal(sameDocumentContent(copy, saved), true);
    assert.equal(sameDocumentContent([], [paragraph('')]), true);
    assert.equal(sameDocumentContent(saved, [...copy, paragraph('Neue Notiz')]), false);
});

test('real text edits, whitespace in code and rich content remain recoverable', () => {
    assert.equal(sameDocumentContent([paragraph('ein Wort')], [paragraph('einWort')]), false);
    assert.equal(sameDocumentContent([paragraph('a')], [paragraph('a\n')]), false);
    assert.equal(sameDocumentContent([paragraph('a')], [{ type: 'p', children: [{ text: 'a', bold: true }] }]), false);
    assert.equal(sameDocumentContent([], [{ ...paragraph(''), listStyleType: 'disc' }]), false);
    const code = (text: string) => ({ type: 'code_block', children: [paragraph(text)] });
    assert.equal(sameDocumentContent([code(' text')], [code('text')]), false);
    const music = { type: 'music', chordpro: '[C]Hallo', children: [{ text: '' }] };
    assert.equal(sameDocumentContent([music], [{ ...music, chordpro: '[G]Hallo' }]), false);
    assert.equal(sameDocumentContent([music], [{ children: [{text:''}], chordpro: music.chordpro, type: 'music' }]), true);
});

test('a later MCP update does not revive matching drafts or remove another tab’s work', () => {
    const matching = { ...draft('a', 1), content: [paragraph('Alt '), paragraph('')] };
    const pending = { ...draft('b', 2), content: [paragraph('Meine Notiz')] };
    const stored = [matching, pending];
    const visible = unmatchedDrafts(stored, [paragraph('Alt')]);
    assert.deepEqual(unmatchedDrafts(visible, [paragraph('Aktualisiert')]), [pending]);
    assert.equal(stored.length, 2);
    assert.deepEqual(unmatchedDrafts(visible, [paragraph('Meine Notiz')]), []);
});

test('intentional spacing is saved but does not become a recovery warning after a remote edit', () => {
    const original = [paragraph('Erster Absatz'), paragraph('Zweiter Absatz')];
    const spaced = [original[0], paragraph(''), original[1]];
    assert.equal(sameStoredDocument(original, spaced), false);
    assert.equal(sameStoredDocument(original, structuredClone(original)), true);
    const backup = { ...draft('layout', 1), content: spaced, layoutOnly: sameDocumentContent(original, spaced) };
    assert.deepEqual(unmatchedDrafts([backup], [paragraph('MCP-Änderung')]), []);
});

import assert from 'node:assert/strict';
import test from 'node:test';
import {
    documentConnectionMessage,
    documentConnectionReason,
    documentSaveNotice,
    shouldRetryDocumentSave,
} from '../../../resources/js/components/editor/document-connection.ts';
import de from '../../../resources/js/locales/de/editor.json' with { type: 'json' };
import en from '../../../resources/js/locales/en/editor.json' with { type: 'json' };

test('offline and failed server requests are distinguished', () => {
    assert.equal(documentConnectionReason(false, false), 'offline');
    assert.equal(documentConnectionReason(false, true), 'offline');
    assert.equal(documentConnectionReason(true, true), 'server');
    assert.equal(documentConnectionReason(true, false), null);
});

test('local safety is only stated when it has been confirmed', () => {
    const base = { reason: 'offline' as const, canEdit: true, locallySaved: false, storageError: false };
    assert.match(de[documentConnectionMessage(base).detail], /soweit möglich/);
    assert.match(de[documentConnectionMessage({ ...base, locallySaved: true }).detail], /sind lokal/);
    assert.match(
        de[documentConnectionMessage({ ...base, locallySaved: true, storageError: true }).detail],
        /nicht verfügbar/,
    );
    assert.doesNotMatch(de[documentConnectionMessage({ ...base, canEdit: false }).detail], /Änderungen/);
});

test('reconnecting retries pending failed saves but never conflicts', () => {
    assert.equal(shouldRetryDocumentSave(true, false, true), true);
    assert.equal(shouldRetryDocumentSave(true, true, true), false);
    assert.equal(shouldRetryDocumentSave(false, false, true), false);
    assert.equal(shouldRetryDocumentSave(true, false, false), false);
});

test('save notices and retry eligibility are independent of translated wording', () => {
    assert.equal(documentSaveNotice(null, false, true), null);
    assert.equal(documentSaveNotice('save-failed', true, true), null);
    assert.equal(documentSaveNotice('save-failed', false, false)?.retry, false);
    for (const [issue, message] of [
        ['remote-change', 'remoteConflict'],
        ['version-conflict', 'versionConflict'],
        ['save-failed', 'saveFailedPending'],
    ] as const) {
        const notice = documentSaveNotice(issue, false, true);
        assert.ok(notice);
        assert.equal(notice.message, message);
        assert.equal(notice.retry, issue === 'save-failed');
        for (const catalog of [de, en]) assert.ok(catalog[notice.message]);
    }
});

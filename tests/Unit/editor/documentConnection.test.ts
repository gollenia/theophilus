import assert from 'node:assert/strict';
import test from 'node:test';
import {
    documentConnectionMessage,
    documentConnectionReason,
    shouldRetryDocumentSave,
} from '../../../resources/js/components/editor/document-connection.ts';

test('offline and failed server requests are distinguished', () => {
    assert.equal(documentConnectionReason(false, false), 'offline');
    assert.equal(documentConnectionReason(false, true), 'offline');
    assert.equal(documentConnectionReason(true, true), 'server');
    assert.equal(documentConnectionReason(true, false), null);
});

test('local safety is only stated when it has been confirmed', () => {
    const base = { reason: 'offline' as const, canEdit: true, locallySaved: false, storageError: false };
    assert.match(documentConnectionMessage(base).detail, /soweit möglich/);
    assert.match(documentConnectionMessage({ ...base, locallySaved: true }).detail, /sind lokal/);
    assert.match(
        documentConnectionMessage({ ...base, locallySaved: true, storageError: true }).detail,
        /nicht verfügbar/,
    );
    assert.doesNotMatch(documentConnectionMessage({ ...base, canEdit: false }).detail, /Änderungen/);
});

test('reconnecting retries pending failed saves but never conflicts', () => {
    assert.equal(shouldRetryDocumentSave(true, false, true), true);
    assert.equal(shouldRetryDocumentSave(true, true, true), false);
    assert.equal(shouldRetryDocumentSave(false, false, true), false);
    assert.equal(shouldRetryDocumentSave(true, false, false), false);
});

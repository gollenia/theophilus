import assert from 'node:assert/strict';
import { test } from 'node:test';
import { documentSaveIndicator } from '../../resources/js/components/editor/document-save-indicator.ts';

test('shows cloud status for saved, pending and disconnected documents', () => {
    assert.equal(documentSaveIndicator('saved', true, false).icon, 'check');
    assert.equal(documentSaveIndicator('saving', true, false).icon, 'sync');
    assert.equal(documentSaveIndicator('saving', false, false).icon, 'off');
    assert.equal(documentSaveIndicator('error', true, true).icon, 'off');
    assert.equal(documentSaveIndicator('error', true, false).label, 'Speichern fehlgeschlagen');
});

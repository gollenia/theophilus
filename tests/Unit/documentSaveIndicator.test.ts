import assert from 'node:assert/strict';
import { test } from 'node:test';
import { documentSaveIndicator } from '../../resources/js/components/editor/document-save-indicator.ts';

test('only shows cloud status for a lost connection and keeps save failures visible', () => {
    assert.equal(documentSaveIndicator('saved', true, false), null);
    assert.equal(documentSaveIndicator('saving', true, false), null);
    assert.equal(documentSaveIndicator('saving', false, false)?.icon, 'off');
    assert.equal(documentSaveIndicator('error', true, true)?.icon, 'off');
    assert.equal(documentSaveIndicator('error', true, false)?.icon, 'error');
    assert.equal(documentSaveIndicator('error', true, false)?.label, 'Speichern fehlgeschlagen');
});

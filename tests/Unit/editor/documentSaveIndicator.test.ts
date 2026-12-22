import assert from 'node:assert/strict';
import { test } from 'node:test';
import { documentSaveIndicator } from '../../../resources/js/components/editor/document-save-indicator.ts';
import de from '../../../resources/js/locales/de/editor.json' with { type: 'json' };

test('only shows cloud status for a lost connection and keeps save failures visible', () => {
    assert.equal(documentSaveIndicator('saved', true, false), null);
    assert.equal(documentSaveIndicator('saving', true, false), null);
    assert.equal(documentSaveIndicator('saving', false, false)?.icon, 'off');
    assert.equal(documentSaveIndicator('error', true, true)?.icon, 'off');
    assert.equal(documentSaveIndicator('error', true, false)?.icon, 'error');
    const failure = documentSaveIndicator('error', true, false);
    assert.ok(failure);
    assert.equal(de[failure.label], 'Speichern fehlgeschlagen');
});

test('realtime interruptions and failed refreshes use the cloud without hiding save errors', () => {
    assert.equal(documentSaveIndicator('saved', true, false, true)?.icon, 'off');
    assert.equal(documentSaveIndicator('saved', true, false, false, true)?.icon, 'off');
    assert.equal(documentSaveIndicator('error', true, false, true)?.icon, 'error');
    assert.equal(documentSaveIndicator('saved', true, false, false, false), null);
});

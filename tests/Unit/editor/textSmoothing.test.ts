import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createPlateEditor } from 'platejs/react';
import { applySmoothedText, collectPlainParagraphs } from '../../../resources/js/components/editor/text-smoothing.ts';

test('selects only plain unformatted paragraphs', () => {
    const editor = createPlateEditor({
        value: [
            { type: 'p', children: [{ text: 'Ein Text' }] },
            { type: 'h1', children: [{ text: 'Überschrift' }] },
            { type: 'p', listStyleType: 'ul', children: [{ text: 'Liste' }] },
            { type: 'p', children: [{ text: 'Fett', bold: true }] },
            { type: 'p', children: [{ text: '' }] },
        ],
    });
    assert.deepEqual(
        collectPlainParagraphs(editor.children).map((snapshot) => snapshot.text),
        ['Ein Text'],
    );
});

test('replaces all paragraphs in one undo batch and rejects stale text', () => {
    const editor = createPlateEditor({
        value: [
            { type: 'p', children: [{ text: 'Erster Text' }] },
            { type: 'p', children: [{ text: 'Zweiter Text' }] },
        ],
    });
    const snapshots = collectPlainParagraphs(editor.children);
    assert.equal(
        applySmoothedText(editor, snapshots, [
            { id: 0, text: 'Erster Satz.' },
            { id: 1, text: 'Zweiter Satz.' },
        ]),
        true,
    );
    assert.equal(editor.api.string([0]), 'Erster Satz.');
    assert.equal(editor.api.string([1]), 'Zweiter Satz.');
    editor.tf.undo();
    assert.equal(editor.api.string([0]), 'Erster Text');
    assert.equal(editor.api.string([1]), 'Zweiter Text');
    editor.tf.insertText('X', { at: { path: [0, 0], offset: 0 } });
    assert.equal(
        applySmoothedText(editor, snapshots, [
            { id: 0, text: 'A' },
            { id: 1, text: 'B' },
        ]),
        false,
    );
    assert.equal(editor.api.string([1]), 'Zweiter Text');
});

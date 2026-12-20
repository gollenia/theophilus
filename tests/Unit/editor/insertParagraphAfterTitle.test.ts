import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createPlateEditor } from 'platejs/react';
import { insertParagraphAfterTitle } from '../../../resources/js/components/editor/insert-paragraph-after-title.ts';

test('inserts and selects a new paragraph before existing content', () => {
    const editor = createPlateEditor({
        value: [
            { id: 'heading', type: 'h1', children: [{ text: 'Bestehende Überschrift' }] },
            { id: 'text', type: 'p', children: [{ text: 'Bestehender Text' }] },
        ],
    });
    insertParagraphAfterTitle(editor);

    assert.equal(editor.children.length, 3);
    assert.equal(editor.children[0].type, 'p');
    assert.equal(editor.api.string([0]), '');
    assert.equal(editor.children[1].id, 'heading');
    assert.equal(editor.children[2].id, 'text');
    assert.deepEqual(editor.selection?.anchor, { path: [0, 0], offset: 0 });
});

test('reuses the sole empty starter paragraph', () => {
    const editor = createPlateEditor({ value: [{ type: 'p', children: [{ text: '' }] }] });
    insertParagraphAfterTitle(editor);

    assert.equal(editor.children.length, 1);
    assert.deepEqual(editor.selection?.anchor, { path: [0, 0], offset: 0 });
});

test('preserves an existing empty block with properties', () => {
    const editor = createPlateEditor({
        value: [{ id: 'todo', type: 'p', listStyleType: 'todo', indent: 1, children: [{ text: '' }] }],
    });
    insertParagraphAfterTitle(editor);

    assert.equal(editor.children.length, 2);
    assert.equal(editor.children[1].id, 'todo');
    assert.equal(editor.children[1].listStyleType, 'todo');
});

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { insertCallout } from '@platejs/callout';
import { TableCellPlugin, TablePlugin, TableRowPlugin } from '@platejs/table/react';
import { KEYS } from 'platejs';
import { createPlateEditor } from 'platejs/react';
import { insertSlashBlock } from '../../../resources/js/components/editor/insert-slash-block.ts';

for (const type of ['hr', 'callout', 'table'] as const) {
    test(`inserting ${type} replaces the empty slash paragraph`, () => {
        const editor = createPlateEditor({
            plugins: [TablePlugin, TableRowPlugin, TableCellPlugin],
            value: [
                { id: 'before', type: 'p', children: [{ text: 'Vorher' }] },
                { id: 'slash', type: 'p', children: [{ text: '' }] },
                { id: 'after', type: 'p', children: [{ text: 'Nachher' }] },
            ],
        });
        editor.tf.select({ path: [1, 0], offset: 0 });
        insertSlashBlock(editor, () => {
            if (type === 'hr') editor.tf.insertNodes({ type: KEYS.hr, children: [{ text: '' }] }, { select: true });
            if (type === 'callout') insertCallout(editor, { icon: '💡', select: true });
            if (type === 'table') editor.getTransforms(TablePlugin).insert.table({}, { select: true });
        });
        assert.deepEqual(
            editor.children.map((node) => node.type),
            ['p', type, 'p'],
        );
        assert.equal(editor.api.string([0]), 'Vorher');
        assert.equal(editor.api.string([2]), 'Nachher');
    });
}

test('insertion preserves a paragraph containing text', () => {
    const editor = createPlateEditor({ value: [{ id: 'text', type: 'p', children: [{ text: 'Text' }] }] });
    editor.tf.select({ path: [0, 0], offset: 4 });
    insertSlashBlock(editor, () => editor.tf.insertNodes({ type: 'hr', children: [{ text: '' }] }));
    assert.equal(editor.api.string([0]), 'Text');
    assert.equal(editor.children[1].type, 'hr');
});

test('a replaced paragraph inside a toggle keeps the inserted block inside it', () => {
    const editor = createPlateEditor({
        value: [
            { id: 'toggle', type: 'toggle', children: [{ text: 'Titel' }] },
            { id: 'slash', type: 'p', indent: 1, children: [{ text: '' }] },
            { id: 'after', type: 'p', children: [{ text: 'Danach' }] },
        ],
    });
    editor.tf.select({ path: [1, 0], offset: 0 });
    insertSlashBlock(editor, () => editor.tf.insertNodes({ id: 'rule', type: 'hr', children: [{ text: '' }] }));
    assert.equal(editor.children[1].type, 'hr');
    assert.equal(editor.children[1].indent, 1);
    assert.equal(editor.children[2].id, 'after');
});

test('a failed or no-op insertion keeps the empty paragraph', () => {
    const editor = createPlateEditor({ value: [{ id: 'slash', type: 'p', children: [{ text: '' }] }] });
    editor.tf.select({ path: [0, 0], offset: 0 });
    insertSlashBlock(editor, () => {});
    assert.equal(editor.children[0].id, 'slash');
});

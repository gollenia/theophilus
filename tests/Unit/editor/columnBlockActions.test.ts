import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ColumnItemPlugin, ColumnPlugin } from '@platejs/layout/react';
import { createPlateEditor } from 'platejs/react';
import { performBlockAction, shortcutBlockPath } from '../../../resources/js/components/editor/blockActions.ts';

const paragraph = (id: string) => ({ id, type: 'p', children: [{ text: id }] });
function fixture() {
    return createPlateEditor({
        plugins: [ColumnPlugin, ColumnItemPlugin],
        value: [
            paragraph('before'),
            {
                type: 'column_group',
                id: 'group',
                children: [
                    { type: 'column', id: 'left', width: '40%', children: [paragraph('a')] },
                    { type: 'column', id: 'right', width: '60%', children: [paragraph('b'), paragraph('c')] },
                ],
            },
            paragraph('after'),
        ],
    });
}

test('actions and shortcuts operate inside the active column', () => {
    const editor = fixture();
    const ids = () => editor.children.map((node) => node.id);
    const path = shortcutBlockPath(editor, [1, 1, 0, 0]);
    assert.deepEqual(path, [1, 1, 0]);
    assert.equal(performBlockAction(editor, path, 'move-up'), false);
    assert.equal(performBlockAction(editor, path, 'move-down'), true);
    assert.equal(editor.api.string(path), 'c');
    assert.equal(performBlockAction(editor, path, 'duplicate'), true);
    assert.equal(editor.api.string([1, 1, 1]), 'c');
    assert.notEqual(editor.api.node([1, 1, 1])?.[0].id, 'c');
    assert.equal(performBlockAction(editor, path, 'delete'), true);
    assert.equal(editor.api.string([1, 1, 1]), 'b');
    assert.equal(performBlockAction(editor, path, 'insert-below'), true);
    assert.equal(editor.api.string([1, 1, 1]), '/');
    assert.equal(performBlockAction(editor, path, 'insert-above'), true);
    assert.equal(editor.api.string([1, 1, 0]), '/');
    assert.equal(editor.api.string([1, 0]), 'a');
    assert.deepEqual(ids(), ['before', 'group', 'after']);
});

test('deleting the last block leaves an editable paragraph and preserves both columns', () => {
    const editor = fixture();
    assert.equal(performBlockAction(editor, [1, 0, 0], 'delete'), true);
    assert.equal(editor.api.node([1, 0, 0])?.[0].type, 'p');
    assert.equal(editor.api.string([1, 0, 0]), '');
    assert.equal(editor.api.node([1, 0])?.[0].width, '40%');
    assert.equal(editor.api.string([1, 1, 0]), 'b');
    assert.equal(performBlockAction(editor, [1, 0], 'delete'), false);
});

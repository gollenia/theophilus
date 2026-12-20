import assert from 'node:assert/strict';
import { test } from 'node:test';
import { SlashPlugin } from '@platejs/slash-command/react';
import { KEYS } from 'platejs';
import { createPlateEditor } from 'platejs/react';
import {
    insertBlockWithMenu,
    mobileBlockMenus,
} from '../../../resources/js/components/editor/insert-block-with-menu.ts';

test('opens the mobile picker on the new paragraph without inserting a slash input', () => {
    const editor = createPlateEditor({
        plugins: [SlashPlugin],
        value: [{ type: 'p', children: [{ text: 'Erster Block' }] }],
    });
    editor.tf.select({ path: [0, 0], offset: 3 });
    let opens = 0;
    mobileBlockMenus.set(editor, () => {
        opens++;
        assert.deepEqual(editor.selection?.anchor, { path: [1, 0], offset: 0 });
    });
    insertBlockWithMenu(editor, [1], 1);
    assert.equal(opens, 1);
    assert.equal(editor.children[1].indent, 1);
    assert.deepEqual(editor.children[1].children, [{ text: '' }]);
    mobileBlockMenus.delete(editor);
    insertBlockWithMenu(editor, [2], 0);
    assert.ok(editor.api.node({ at: [2], match: { type: KEYS.slashInput } }));
});

for (const indent of [0, 1, 2]) {
    test(`inserts a slash menu in the new paragraph with indent ${indent}`, () => {
        const editor = createPlateEditor({
            plugins: [SlashPlugin],
            value: [
                { type: 'p', children: [{ text: 'Erster Block' }] },
                { type: 'p', children: [{ text: 'Nächster Block' }] },
            ],
        });
        editor.tf.select({ path: [0, 0], offset: 3 });
        editor.tf.focus = () => {
            throw new Error('Das Menü fokussiert sein Eingabefeld selbst.');
        };
        insertBlockWithMenu(editor, [1], indent);
        assert.equal(editor.api.string([0]), 'Erster Block');
        assert.equal(editor.api.string([2]), 'Nächster Block');
        assert.equal(editor.children[1].indent ?? 0, indent);
        assert.ok(editor.api.node({ at: [1], match: { type: KEYS.slashInput } }));
        assert.equal(editor.api.string([1]), '');
    });
}

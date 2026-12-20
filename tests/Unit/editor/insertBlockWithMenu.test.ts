import assert from 'node:assert/strict';
import { test } from 'node:test';
import { SlashPlugin } from '@platejs/slash-command/react';
import { KEYS } from 'platejs';
import { createPlateEditor } from 'platejs/react';
import { insertBlockWithMenu } from '../../../resources/js/components/editor/insert-block-with-menu.ts';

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

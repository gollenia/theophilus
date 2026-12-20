import assert from 'node:assert/strict';
import { test } from 'node:test';
import { TableCellPlugin, TablePlugin, TableRowPlugin } from '@platejs/table/react';
import { ExitBreakPlugin } from 'platejs';
import { createPlateEditor } from 'platejs/react';
import { ExitBreakKit } from '../../../resources/js/components/editor/plugins/exit-break-kit.ts';

for (const before of [false, true]) {
    test(`exit break inserts a paragraph ${before ? 'before' : 'after'} the table`, () => {
        const editor = createPlateEditor({
            plugins: [...ExitBreakKit, TablePlugin, TableRowPlugin, TableCellPlugin],
            value: [
                {
                    type: 'table',
                    children: [
                        {
                            type: 'tr',
                            children: [{ type: 'td', children: [{ type: 'p', children: [{ text: 'Inhalt' }] }] }],
                        },
                    ],
                },
            ],
        });
        editor.tf.select({ path: [0, 0, 0, 0, 0], offset: 3 });

        const exitBreak = editor.getTransforms(ExitBreakPlugin).exitBreak;
        if (before) exitBreak.insertBefore({});
        else exitBreak.insert({});

        assert.deepEqual(
            editor.children.map((node) => node.type),
            before ? ['p', 'table'] : ['table', 'p'],
        );
        assert.equal(editor.api.string(before ? [1] : [0]), 'Inhalt');
    });
}

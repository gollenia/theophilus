import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createPlateEditor } from 'platejs/react';
import { insertSlashBlock } from '../../../resources/js/components/editor/insert-slash-block.ts';
import { insertedSourceBlock } from '../../../resources/js/components/editor/source-context.ts';

for (const type of ['outline', 'music', 'mermaid', 'equation']) {
    test(`only inserting a new ${type} block requests its source editor`, async () => {
        const editor = createPlateEditor({
            value: [
                { type: 'p', children: [{ text: '' }] },
                { type, children: [{ text: '' }] },
            ],
        });
        editor.tf.select({ path: [0, 0], offset: 0 });
        insertSlashBlock(editor, () => editor.tf.insertNodes({ type, children: [{ text: '' }] }, { select: true }));
        assert.equal(insertedSourceBlock(editor), editor.children[0]);
        editor.tf.select([1]);
        assert.equal(insertedSourceBlock(editor), undefined);
        await Promise.resolve();
        editor.tf.select([0]);
        assert.equal(insertedSourceBlock(editor), undefined);
    });
}

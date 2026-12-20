import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createPlateEditor, createPlatePlugin } from 'platejs/react';
import { setBibleDisplay } from '../../../resources/js/components/editor/bible-display.ts';
import type { Reference } from '../../../resources/js/components/editor/plugins/bible-kit.tsx';

function editorWithReference() {
    const editor = createPlateEditor({
        plugins: [
            createPlatePlugin({ key: 'bible_reference', node: { isElement: true, isInline: true, isVoid: true } }),
        ],
        value: [
            {
                type: 'p',
                children: [
                    { text: 'Vorher ' },
                    {
                        type: 'bible_reference',
                        book: 'johannes',
                        chapter: 3,
                        start: 16,
                        end: 16,
                        translation: 'test',
                        label: 'Johannes 3,16',
                        children: [{ text: '' }],
                    },
                    { text: ' Nachher' },
                ],
            },
        ],
    });
    const reference = editor.api.node<Reference>([0, 1])?.[0];
    assert.ok(reference);
    return { editor, reference };
}

test('loads the verse when embedding it and keeps surrounding text intact', async () => {
    const { editor, reference } = editorWithReference();
    await setBibleDisplay(editor, [0, 1], reference, 'inline', async () => [
        { chapter: 3, verse: 16, text: 'Denn Gott liebte die Welt.' },
    ]);
    const updated = editor.api.node<Reference>([0, 1])?.[0];
    assert.equal(updated?.display, 'inline');
    assert.equal(updated?.verses?.[0].text, 'Denn Gott liebte die Welt.');
    assert.equal(editor.api.string([0, 0]), 'Vorher ');
    assert.equal(editor.api.string([0, 2]), ' Nachher');
});

test('keeps the existing display if loading fails', async () => {
    const { editor, reference } = editorWithReference();
    await assert.rejects(
        setBibleDisplay(editor, [0, 1], reference, 'inline', async () => {
            throw new Error('Nicht verfügbar');
        }),
    );
    assert.equal(editor.api.node<Reference>([0, 1])?.[0].display, undefined);
});

test('switches to no embedding without loading verses', async () => {
    const { editor, reference } = editorWithReference();
    await setBibleDisplay(editor, [0, 1], reference, 'none', async () => {
        throw new Error('Darf nicht laden');
    });
    assert.equal(editor.api.node<Reference>([0, 1])?.[0].display, 'none');
});

test('does not replace a reference that changed while verses loaded', async () => {
    const { editor, reference } = editorWithReference();
    await assert.rejects(
        setBibleDisplay(editor, [0, 1], reference, 'inline', async () => {
            editor.tf.setNodes({ chapter: 4 }, { at: [0, 1] });
            return [{ chapter: 3, verse: 16, text: 'Alter Text' }];
        }),
    );
    assert.equal(editor.api.node<Reference>([0, 1])?.[0].display, undefined);
});

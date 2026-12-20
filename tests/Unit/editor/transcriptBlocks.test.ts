import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createPlateEditor } from 'platejs/react';
import {
    originalTranscriptBlocks,
    toEditorBlocks,
    transcriptTextChunks,
} from '../../../resources/js/components/editor/transcript-blocks.ts';

test('long transcripts are split without losing text or cutting surrogate pairs', () => {
    const text = `${'a '.repeat(8000)}😀${'b '.repeat(8000)}`;
    const chunks = transcriptTextChunks(text, 1000);
    assert.ok(chunks.length > 1);
    assert.equal(chunks.join(''), text);
    assert.ok(chunks.every((chunk) => chunk.length <= 1000 && !/[\uD800-\uDBFF]$/.test(chunk)));
});

test('original transcript paragraphs and formatted blocks can be inserted and undone as one change', () => {
    const original = originalTranscriptBlocks('Erster Absatz.\n\nZweiter Absatz.');
    assert.deepEqual(
        original.map((block) => block.text),
        ['Erster Absatz.', 'Zweiter Absatz.'],
    );
    const editor = createPlateEditor({ value: [{ type: 'p', children: [{ text: 'Vorher' }] }] });
    editor.tf.withNewBatch(() =>
        editor.tf.insertNodes(toEditorBlocks([...original, { type: 'ul', text: 'Aufgabe' }]), { at: [1] }),
    );
    assert.equal(editor.children.length, 4);
    assert.equal(editor.children[3].listStyleType, 'ul');
    editor.tf.undo();
    assert.equal(editor.children.length, 1);
});

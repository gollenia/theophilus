import assert from 'node:assert/strict';
import { test } from 'node:test';
import { LinkPlugin } from '@platejs/link/react';
import { createPlateEditor } from 'platejs/react';
import { insertInternalLink } from '../../../resources/js/components/editor/insert-internal-link.ts';

const url = '/d/1234567890123456789012';

test('linking selected text preserves the words and formatting', () => {
    const editor = createPlateEditor({
        plugins: [LinkPlugin],
        value: [{ type: 'p', children: [{ text: 'Ein Text', bold: true }] }],
    });
    editor.tf.select({ anchor: { path: [0, 0], offset: 4 }, focus: { path: [0, 0], offset: 8 } });
    assert.equal(insertInternalLink(editor, url, 'Anderer Titel'), true);
    const link = editor.children[0].children[1];
    assert.equal(link.url, url);
    assert.deepEqual(link.children, [{ text: 'Text', bold: true }]);
    assert.equal(editor.api.string([0]), 'Ein Text');
});

test('changing an existing link preserves its text', () => {
    const editor = createPlateEditor({
        plugins: [LinkPlugin],
        value: [{ type: 'p', children: [{ type: 'a', url: '/old', children: [{ text: 'Mein Text' }] }] }],
    });
    editor.tf.select({ path: [0, 0, 0], offset: 2 });
    assert.equal(insertInternalLink(editor, `${url}#b=block`, 'Neuer Titel'), true);
    const link = editor.children[0].children.find((node) => node.type === 'a');
    assert.equal(link?.url, `${url}#b=block`);
    assert.equal(editor.api.string([0]), 'Mein Text');
});

test('a collapsed selection uses the page title', () => {
    const editor = createPlateEditor({ plugins: [LinkPlugin], value: [{ type: 'p', children: [{ text: '' }] }] });
    editor.tf.select({ path: [0, 0], offset: 0 });
    assert.equal(insertInternalLink(editor, url, 'Seite'), true);
    assert.equal(editor.api.string([0]), 'Seite');
});

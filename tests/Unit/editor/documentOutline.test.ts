import assert from 'node:assert/strict';
import { test } from 'node:test';
import { getDocumentOutline } from '../../../resources/js/components/editor/document-outline.ts';

test('extracts nonempty headings in document order, including nested blocks', () => {
    const outline = getDocumentOutline([
        { id: 'first', type: 'h1', children: [{ text: 'Erster ' }, { text: 'Titel', bold: true }] },
        { type: 'p', children: [{ text: 'Text' }] },
        { type: 'column', children: [{ type: 'h3', children: [{ text: 'Unterpunkt' }] }] },
        { id: 'empty', type: 'h2', children: [{ text: '  ' }] },
        { id: 'last', type: 'h6', children: [{ text: 'Ende' }] },
    ]);
    assert.deepEqual(outline, [
        { id: 'first', path: [0], title: 'Erster Titel', depth: 1 },
        { path: [2, 0], title: 'Unterpunkt', depth: 3 },
        { id: 'last', path: [4], title: 'Ende', depth: 6 },
    ]);
});

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { IndentPlugin } from '@platejs/indent/react';
import { TogglePlugin } from '@platejs/toggle/react';
import { createPlateEditor } from 'platejs/react';
import {
    adjacentBlockGroup,
    blockGroupEnd,
    enclosingToggleIds,
    insertInsideToggle,
    moveBlockGroup,
    toggleAncestorIndexes,
    toggleContentIndent,
    toggleFrameSegments,
} from '../../../resources/js/components/editor/toggle-structure.ts';

test('associates nested toggle content and list items with their enclosing toggles', () => {
    const blocks = [
        { id: 'outside', type: 'p' },
        { id: 'outer', type: 'toggle' },
        { id: 'content', type: 'p', indent: 1 },
        { id: 'inner', type: 'toggle', indent: 1 },
        { id: 'item', type: 'p', indent: 3, listStyleType: 'disc' },
        { id: 'outer-content', type: 'p', indent: 1 },
        { id: 'after', type: 'p' },
    ];

    assert.deepEqual(toggleAncestorIndexes(blocks), [[], [], [1], [1], [1, 3], [1], []]);
});

test('finds only toggle blocks enclosing a heading', () => {
    const blocks = [
        { id: 'outer', type: 'toggle' },
        { id: 'inner', type: 'toggle', indent: 1 },
        { type: 'h2', indent: 2 },
        { type: 'h2', indent: 1 },
        { type: 'h1' },
    ];
    assert.deepEqual(enclosingToggleIds(blocks, 2), ['outer', 'inner']);
    assert.deepEqual(enclosingToggleIds(blocks, 3), ['outer']);
    assert.deepEqual(enclosingToggleIds(blocks, 4), []);
});

test('keeps nested blocks and lists with their toggle when finding the next group', () => {
    const blocks = [
        { type: 'toggle' },
        { type: 'p', indent: 1 },
        { type: 'toggle', indent: 1 },
        { type: 'p', indent: 2 },
        { type: 'p', indent: 2, listStyleType: 'disc' },
        { type: 'p' },
    ];
    assert.equal(blockGroupEnd(blocks, 0), 5);
    assert.equal(blockGroupEnd(blocks, 2), 4);
    assert.equal(adjacentBlockGroup(blocks, 0, 1), 5);
    assert.equal(adjacentBlockGroup(blocks, 5, -1), 0);
    assert.equal(adjacentBlockGroup(blocks, 1, -1), null);
});

test('moves a toggle together with its content using the editor', () => {
    const editor = createPlateEditor({
        value: [
            { id: 'a', type: 'toggle', children: [{ text: 'Titel' }] },
            { id: 'b', type: 'p', indent: 1, children: [{ text: 'Inhalt' }] },
            { id: 'c', type: 'p', children: [{ text: 'Danach' }] },
        ],
    });
    assert.equal(moveBlockGroup(editor, 0, 1), true);
    assert.deepEqual(
        editor.children.map((node) => node.id),
        ['c', 'a', 'b'],
    );
    assert.equal(toggleContentIndent(editor.children, 2), 1);
    assert.equal(moveBlockGroup(editor, 1, -1), true);
    assert.deepEqual(
        editor.children.map((node) => node.id),
        ['a', 'b', 'c'],
    );
});

test('does not move the final child across its enclosing toggle boundary', () => {
    const blocks = [{ type: 'toggle' }, { type: 'p', indent: 1 }, { type: 'p' }];
    assert.equal(adjacentBlockGroup(blocks, 1, 1), null);
    assert.equal(adjacentBlockGroup(blocks, 2, -1), 0);
});

test('allows typing a title and creating editable content with the Plate toggle', () => {
    const editor = createPlateEditor({
        plugins: [IndentPlugin, TogglePlugin],
        value: [{ id: 'toggle', type: 'toggle', children: [{ text: '' }] }],
    });
    editor.tf.select({ anchor: { path: [0, 0], offset: 0 }, focus: { path: [0, 0], offset: 0 } });
    editor.tf.insertText('Titel');
    editor.getApi(TogglePlugin).toggle.toggleIds(['toggle'], true);
    editor.tf.insertBreak();
    editor.tf.insertText('Inhalt');
    assert.equal(editor.children[0].children[0].text, 'Titel');
    assert.equal(editor.children[1].type, 'p');
    assert.equal(editor.children[1].indent, 1);
    assert.equal(editor.children[1].children[0].text, 'Inhalt');
});

test('keeps an inserted block inside the current toggle', () => {
    const editor = createPlateEditor({
        value: [
            { id: 'toggle', type: 'toggle', children: [{ text: 'Titel' }] },
            { id: 'content', type: 'p', indent: 1, children: [{ text: 'Inhalt' }] },
            { id: 'after', type: 'p', children: [{ text: 'Danach' }] },
        ],
    });
    editor.tf.select({ anchor: { path: [1, 0], offset: 0 }, focus: { path: [1, 0], offset: 0 } });
    insertInsideToggle(editor, () =>
        editor.tf.insertNodes({ id: 'image', type: 'img', children: [{ text: '' }] }, { at: [2] }),
    );
    assert.equal(editor.children[2].id, 'image');
    assert.equal(editor.children[2].indent, 1);
    assert.equal(editor.children[3].id, 'after');
});

test('frames only visible toggle content and closes nested frames at the right block', () => {
    const blocks = [
        { type: 'toggle' },
        { type: 'p', indent: 1 },
        { type: 'toggle', indent: 1 },
        { type: 'p', indent: 2 },
        { type: 'p', indent: 1 },
        { type: 'p' },
    ];
    const closed = toggleFrameSegments(blocks, new Set());
    assert.deepEqual(closed[0], [{ index: 0, depth: 0, first: true, last: true }]);
    assert.deepEqual(closed[1], []);
    const outerOpen = toggleFrameSegments(blocks, new Set([0]));
    assert.deepEqual(outerOpen[2], [
        { index: 0, depth: 0, first: false, last: false },
        { index: 2, depth: 1, first: true, last: true },
    ]);
    assert.equal(outerOpen[4][0].last, true);
    const allOpen = toggleFrameSegments(blocks, new Set([0, 2]));
    assert.equal(allOpen[3][1].last, true);
    assert.deepEqual(allOpen[5], []);
});

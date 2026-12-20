import assert from 'node:assert/strict';
import { test } from 'node:test';
import { blockShortcut } from '../../../resources/js/components/editor/blockShortcuts.ts';
import { performBlockAction } from '../../../resources/js/components/editor/blockActions.ts';
import { createPlateEditor } from 'platejs/react';

const event = (key: string, changes: Partial<Parameters<typeof blockShortcut>[0]> = {}) => ({
    key, ctrlKey: true, metaKey: false, altKey: true, shiftKey: false, repeat: false,
    isComposing: false, defaultPrevented: false, getModifierState: () => false, ...changes,
});

test('maps editor block shortcuts including the Mac modifier', () => {
    assert.equal(blockShortcut(event('Backspace')), 'delete');
    assert.equal(blockShortcut(event('ArrowUp')), 'move-up');
    assert.equal(blockShortcut(event('ArrowDown')), 'move-down');
    assert.equal(blockShortcut(event('ArrowUp', { shiftKey: true })), 'insert-above');
    assert.equal(blockShortcut(event('ArrowDown', { shiftKey: true })), 'insert-below');
    assert.equal(blockShortcut(event('D', { shiftKey: true, ctrlKey: false, metaKey: true })), 'duplicate');
});

test('ignores repeated, composing, prevented and AltGr events', () => {
    assert.equal(blockShortcut(event('Backspace', { repeat: true })), null);
    assert.equal(blockShortcut(event('Backspace', { isComposing: true })), null);
    assert.equal(blockShortcut(event('Backspace', { defaultPrevented: true })), null);
    assert.equal(blockShortcut(event('Backspace', { getModifierState: () => true })), null);
    assert.equal(blockShortcut(event('Backspace', { altKey: false })), null);
});

test('block actions move, duplicate, and remove the selected block', () => {
    const editor = createPlateEditor({ value: [
        { id: 'a', type: 'p', children: [{ text: 'Erster' }] },
        { id: 'b', type: 'p', children: [{ text: 'Zweiter' }] },
    ] });

    assert.equal(performBlockAction(editor, 0, 'move-down'), true);
    assert.deepEqual(editor.children.map((node) => node.id), ['b', 'a']);
    assert.equal(performBlockAction(editor, 1, 'duplicate'), true);
    assert.equal(editor.children.length, 3);
    assert.notEqual(editor.children[2].id, 'a');
    assert.equal(performBlockAction(editor, 1, 'delete'), true);
    assert.equal(editor.children.length, 2);
});

test('inserts a new block before or after the selected block', () => {
    const editor = createPlateEditor({ value: [{ id: 'a', type: 'p', children: [{ text: 'Original' }] }] });

    assert.equal(performBlockAction(editor, 0, 'insert-above'), true);
    assert.equal(editor.children[1].id, 'a');
    assert.equal(performBlockAction(editor, 1, 'insert-below'), true);
    assert.equal(editor.children[1].id, 'a');
    assert.equal(editor.children.length, 3);
});

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isWorkspaceShortcut } from '../../../resources/js/components/workspace/shortcuts.ts';

function shortcut(overrides: Partial<KeyboardEvent> = {}): KeyboardEvent {
    return {
        key: 'i',
        ctrlKey: true,
        metaKey: false,
        altKey: true,
        shiftKey: false,
        defaultPrevented: false,
        repeat: false,
        isComposing: false,
        getModifierState: () => false,
        ...overrides,
    } as KeyboardEvent;
}

test('matches control or command with alt and the requested key', () => {
    assert.equal(isWorkspaceShortcut(shortcut(), 'i'), true);
    assert.equal(isWorkspaceShortcut(shortcut({ key: 'V', ctrlKey: false, metaKey: true }), 'v'), true);
    assert.equal(isWorkspaceShortcut(shortcut(), 'v'), false);
    assert.equal(isWorkspaceShortcut(shortcut({ altKey: false }), 'i'), false);
});

test('ignores composing, repeated, already handled, shifted and AltGraph input', () => {
    for (const changes of [
        { isComposing: true },
        { repeat: true },
        { defaultPrevented: true },
        { shiftKey: true },
        { getModifierState: () => true },
    ]) {
        assert.equal(isWorkspaceShortcut(shortcut(changes), 'i'), false);
    }
});

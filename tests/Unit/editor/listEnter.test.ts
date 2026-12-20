import assert from 'node:assert/strict';
import { test } from 'node:test';
import { IndentPlugin } from '@platejs/indent/react';
import { ListPlugin } from '@platejs/list/react';
import { getEditorPlugin, KEYS } from 'platejs';
import { createPlateEditor } from 'platejs/react';
import { ListEnterPlugin } from '../../../resources/js/components/editor/plugins/list-enter-plugin.ts';

function makeEditor(style: string, text = 'Eintrag') {
    const editor = createPlateEditor({
        plugins: [IndentPlugin, ListPlugin, ListEnterPlugin],
        value: [
            {
                type: KEYS.p,
                indent: 1,
                listStyleType: style,
                ...(style === KEYS.listTodo ? { checked: true } : {}),
                children: [{ text }],
            },
        ],
    });
    editor.tf.select({ path: [0, 0], offset: text.length });
    return editor;
}

function pressEnter(editor: ReturnType<typeof makeEditor>, overrides: Record<string, unknown> = {}) {
    let prevented = false;
    const event = {
        key: 'Enter',
        nativeEvent: { isComposing: false, keyCode: 13 },
        target: {},
        preventDefault: () => {
            prevented = true;
        },
        ...overrides,
    };
    const handler = editor.getPlugin(ListEnterPlugin).handlers.onKeyDown;
    const handled = handler?.({ ...getEditorPlugin(editor, ListEnterPlugin), event } as never);
    return { handled, prevented };
}

for (const style of [KEYS.ul, KEYS.ol, KEYS.listTodo]) {
    test(`Enter creates another ${style} item`, () => {
        const editor = makeEditor(style);
        assert.deepEqual(pressEnter(editor), { handled: true, prevented: true });
        assert.equal(editor.children.length, 2);
        assert.equal(editor.children[1].listStyleType, style);
        assert.equal(editor.api.string([0]), 'Eintrag');
        assert.equal(editor.api.string([1]), '');
        if (style === KEYS.listTodo) assert.equal(editor.children[1].checked, false);
    });

    test(`Enter on an empty ${style} item exits the list`, () => {
        const editor = makeEditor(style, '');
        pressEnter(editor);
        assert.equal(editor.children.length, 1);
        assert.equal(editor.children[0].listStyleType, undefined);
    });
}

test('modified Enter and composition are left to the editor', () => {
    for (const overrides of [
        { shiftKey: true },
        { metaKey: true },
        { nativeEvent: { isComposing: true, keyCode: 13 } },
        { nativeEvent: { isComposing: false, keyCode: 229 } },
    ]) {
        const editor = makeEditor(KEYS.ul);
        assert.deepEqual(pressEnter(editor, overrides), { handled: false, prevented: false });
        assert.equal(editor.children.length, 1);
    }
});

test('Enter in a regular paragraph remains untouched', () => {
    const editor = makeEditor(KEYS.ul);
    editor.tf.unsetNodes(['indent', 'listStyleType'], { at: [0] });
    assert.deepEqual(pressEnter(editor), { handled: false, prevented: false });
});

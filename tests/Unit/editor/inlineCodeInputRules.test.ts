import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BaseBoldPlugin, BaseCodePlugin, BaseItalicPlugin, BaseUnderlinePlugin } from '@platejs/basic-nodes';
import { createSlateEditor } from 'platejs';
import { basicMarkInputRules } from '../../../resources/js/components/editor/plugins/basicMarkInputRules.ts';

function typeText(text: string, code: boolean) {
    const editor = createSlateEditor({
        plugins: [
            BaseBoldPlugin.configure({ inputRules: basicMarkInputRules.bold }),
            BaseItalicPlugin.configure({ inputRules: basicMarkInputRules.italic }),
            BaseUnderlinePlugin.configure({ inputRules: basicMarkInputRules.underline }),
            BaseCodePlugin.configure({ inputRules: basicMarkInputRules.code }),
        ],
        value: [{ type: 'p', children: [code ? { text: '', code: true } : { text: '' }] }],
    });
    editor.tf.select({ path: [0, 0], offset: 0 });
    for (const character of text) editor.tf.insertText(character);
    return editor.children[0].children;
}

test('preserves markdown characters inside inline code', () => {
    assert.deepEqual(typeText('__init__.py', true), [{ text: '__init__.py', code: true }]);
    assert.deepEqual(typeText('**value**', true), [{ text: '**value**', code: true }]);
    assert.deepEqual(typeText('`value`', true), [{ text: '`value`', code: true }]);
});

test('still formats markdown outside inline code', () => {
    assert.deepEqual(typeText('**value**', false), [{ text: 'value', bold: true }]);
    assert.deepEqual(typeText('`value`', false), [{ text: 'value', code: true }]);
});

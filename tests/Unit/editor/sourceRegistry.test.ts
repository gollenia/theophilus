import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isSourceBlock } from '../../../resources/js/components/editor/source-context.ts';
import { getSourceEditor } from '../../../resources/js/components/editor/source-registry.ts';

test('inline and block equations use the same editor definition', () => {
    const equation = getSourceEditor('equation');
    assert.equal(getSourceEditor('inline_equation'), equation);
    assert.equal(equation?.field, 'texExpression');
    assert.equal(equation?.syntax({}, null).language, 'latex');
    assert.ok(equation?.actions && equation.inspector);
});

test('each source type opts into actions and inspector settings independently', () => {
    const music = getSourceEditor('music');
    const mermaid = getSourceEditor('mermaid');
    assert.ok(music?.actions && music.inspector);
    assert.equal(music.field, 'chordpro');
    assert.ok(mermaid?.inspector);
    assert.equal(mermaid.field, 'source');
    assert.equal(mermaid.syntax({}, null).language, 'mermaid');
    assert.equal(mermaid.actions, undefined);
    for (const type of ['p', 'constructor', undefined]) {
        assert.equal(getSourceEditor(type), undefined);
        assert.equal(isSourceBlock(type), false);
    }
});

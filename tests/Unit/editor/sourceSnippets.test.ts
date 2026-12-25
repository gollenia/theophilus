import assert from 'node:assert/strict';
import test from 'node:test';
import { nextSnippetField, prevSnippetField } from '@codemirror/autocomplete';
import { EditorState, type Transaction } from '@codemirror/state';
import type { EditorView } from '@codemirror/view';
import katex from 'katex';
import 'katex/contrib/mhchem';
import { equationExpression } from '../../../resources/js/components/editor/equation-mode.ts';
import { getSourceEditor } from '../../../resources/js/components/editor/source-registry.ts';
import { insertSourceSnippet, type SourceSnippet } from '../../../resources/js/components/editor/source-snippets.ts';

function tools(type: string, mode = 'math') {
    const toolbar = getSourceEditor(type)?.toolbar?.({ mode, type, children: [] });
    assert.ok(toolbar);
    return [...toolbar.groups.flat(), ...toolbar.more, ...(toolbar.greek ?? [])];
}
function insert(tool: SourceSnippet, doc = '') {
    const view = {
        state: EditorState.create({ doc, selection: { anchor: 0, head: doc.length } }),
        dispatch: (tr: Transaction) => {
            view.state = tr.state;
        },
        focus() {},
    } as EditorView;
    insertSourceSnippet(view, tool);
    return view;
}
test('fraction fields navigate forwards and backwards and exit after the final brace', () => {
    const view = insert(tools('equation')[0]);
    assert.equal(view.state.doc.toString(), '\\frac{}{}');
    assert.equal(view.state.selection.main.head, 6);
    assert.ok(nextSnippetField(view));
    assert.equal(view.state.selection.main.head, 8);
    assert.ok(prevSnippetField(view));
    assert.equal(view.state.selection.main.head, 6);
    nextSnippetField(view);
    nextSnippetField(view);
    assert.equal(view.state.selection.main.head, 9);
});
test('selected text stays literal inside nested expressions and song sections', () => {
    const text = String.raw`\sqrt{a} + #{2}`;
    const view = insert(tools('inline_equation')[0], text);
    assert.equal(view.state.doc.toString(), `\\frac{${text}}{}`);
    assert.equal(view.state.selection.main.head, view.state.doc.length - 1);
    assert.equal(
        insert(tools('music')[0], 'one\ntwo').state.doc.toString(),
        '{start_of_verse}\none\ntwo\n{end_of_verse}',
    );
});
test('Mermaid starts an empty flowchart and can wrap an existing edge in a group', () => {
    const items = tools('mermaid');
    assert.equal(insert(items[0]).state.doc.toString(), 'flowchart LR\n    A[Text]');
    const group = items.find((item) => item.label === 'group');
    assert.ok(group);
    assert.equal(insert(group, 'X --> Y').state.doc.toString(), 'subgraph G\n    X --> Y\nend');
});
test('every formula snippet renders with its mode wrapper', () => {
    for (const mode of ['math', 'chemistry', 'units']) {
        for (const tool of tools('equation', mode)) {
            const texExpression = insert(tool).state.doc.toString();
            assert.doesNotMatch(texExpression, /#\{\d/);
            katex.renderToString(equationExpression({ mode, texExpression }), { throwOnError: true });
        }
    }
});

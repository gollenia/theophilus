import assert from 'node:assert/strict';
import test from 'node:test';
import { highlightSource } from '../../../resources/js/components/editor/source-highlight.ts';

test('LaTeX distinguishes escaped percent signs and comments', () => {
    const source = String.raw`\alpha^2 \% % comment`;
    assert.deepEqual(highlightSource('texExpression', source).map(token => token.text), [
        '\\alpha', '^', '\\%', '% comment',
    ]);
});

test('Mermaid preserves offsets after unicode labels and skips keywords in comments', () => {
    const source = 'flowchart LR\n A["🌱"] --> B\n %% end';
    const tokens = highlightSource('source', source);
    assert.deepEqual(tokens.map(token => token.text), ['flowchart', 'LR', '"🌱"', '-->', '%% end']);
    for (const token of tokens) assert.equal(source.slice(token.start, token.start + token.text.length), token.text);
});

test('ChordPro keeps its own comment and directive syntax', () => {
    const tokens = highlightSource('chordpro', '# note\n{title: Test}');
    assert.deepEqual(tokens.map(token => token.kind), ['comment', 'text', 'directive']);
});

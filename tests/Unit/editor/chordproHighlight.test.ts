import assert from 'node:assert/strict';
import { test } from 'node:test';
import { highlightChordPro } from '../../../resources/js/components/editor/chordpro-highlight.ts';

test('highlights chords, directives and comments while preserving the original text', () => {
    const source = '{title: Ein Lied}\n[C]Hallo [G7]Welt\n  # Hinweis [Am]\n\nUnvollständig [Dm';
    const tokens = highlightChordPro(source);
    assert.equal(tokens.map((token) => token.text).join(''), source);
    assert.deepEqual(tokens.filter((token) => token.kind !== 'text').map(({ kind, text }) => [kind, text]), [
        ['directive', '{title: Ein Lied}'], ['chord', '[C]'], ['chord', '[G7]'], ['comment', '  # Hinweis [Am]'],
    ]);
    assert.equal(new Set(tokens.map((token) => token.start)).size, tokens.length);
});

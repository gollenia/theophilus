import assert from 'node:assert/strict';
import { test } from 'node:test';
import { formatMusic } from '../../resources/js/components/editor/music.ts';

test('transposes chords and the selected key without changing the source', () => {
    const source = '[C]Hallo [G]Welt';
    const result = formatMusic(source, 'C', 1);
    assert.equal(result.key, 'C#');
    assert.deepEqual(
        result.paragraphs[0].lines[0].parts.map(({ chords, lyrics }) => ({ chords, lyrics })),
        [
            { chords: 'C#', lyrics: 'Hallo ' },
            { chords: 'G#', lyrics: 'Welt' },
        ],
    );
    assert.match(result.text, /C#\s+G#/);
    assert.equal(source, '[C]Hallo [G]Welt');
    assert.equal(formatMusic(source, 'C', -1).key, 'B');
    assert.equal(formatMusic(source, 'C', 0).key, 'C');
});

test('preserves song headings, sections and comments as plain text', () => {
    const result = formatMusic(
        '{title: Lied}\n{start_of_chorus: Refrain}\n{comment: Leise}\n[C]Hallo\n{end_of_chorus}',
        null,
        0,
    );
    assert.equal(result.title, 'Lied');
    assert.equal(result.paragraphs[0].label, 'Refrain');
    assert.equal(result.paragraphs[0].lines[0].parts[0].lyrics, 'Leise');
});

test('uses the ChordPro key when no separate key is selected', () => {
    assert.equal(formatMusic('{key: Am}\n[Am]Lied', null, 2).key, 'Bm');
    assert.equal(formatMusic('[C]Lied', null, 1).key, null);
});

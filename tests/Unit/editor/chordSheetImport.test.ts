import assert from 'node:assert/strict';
import { test } from 'node:test';
import { importChordSheet } from '../../../resources/js/components/editor/chord-sheet-import.ts';
import { formatMusic } from '../../../resources/js/components/editor/music.ts';

test('imports aligned chord lines and markdown-bold chord names', () => {
    const source = [
        '**C**               **G**              **C**',
        "There's more that rises in the morning than the sun",
        '**G/B**       **Am**            **Esus**       **E**     **F**',
        'More that shines in the night than just the moon',
        '&#x20;       **Dm**                  **Gsus** **G**         **C**    **G/B**  **Am**',
        "There's more than just this fire here that keeps me  warm    &#x20;",
        '**D**                                **Gsus**  **G**',
        'In a shelter that is larger than this room &#x20;',
    ].join('\n');
    const imported = importChordSheet(source);
    const lines = formatMusic(imported, null, 0).paragraphs[0].lines;
    assert.deepEqual(
        lines.map((line) => line.parts.map((part) => part.chords).filter(Boolean)),
        [
            ['C', 'G', 'C'],
            ['G/B', 'Am', 'Esus', 'E', 'F'],
            ['Dm', 'Gsus', 'G', 'C', 'G/B', 'Am'],
            ['D', 'Gsus', 'G'],
        ],
    );
    assert.equal(
        lines[0].parts.map((part) => part.lyrics).join(''),
        "There's more that rises in the morning than the sun",
    );
    assert.match(imported, /^\[C\]There's more tha\[G\]t rises/);
    assert.match(imported, /\[Esus\]night/);
});

test('supports tabs, empty lines, chords beyond the lyric and chord-only lines', () => {
    assert.equal(importChordSheet('C\tG\n123456789'), '[C]12345678[G]9');
    assert.equal(importChordSheet('C      G\nHello\n\nAm F'), '[C]Hello[G]\n\n[Am][F]');
});

test('keeps already formatted ChordPro and ordinary lyrics', () => {
    assert.equal(importChordSheet('{title: Lied}\n[C]Hallo [G]Welt'), '{title: Lied}\n[C]Hallo [G]Welt');
    assert.equal(importChordSheet('Hello world\n\nAnother line'), 'Hello world\n\nAnother line');
    assert.equal(importChordSheet(''), '');
});

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { formatMusic } from '../../../resources/js/components/editor/music.ts';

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

test('resolves standard guitar chord diagrams including flat spellings and transpositions', () => {
    const result = formatMusic('[C]Text [Bb]mehr', null, 0);
    const [c, bb] = result.paragraphs[0].lines[0].parts;
    assert.deepEqual(c.diagram?.frets, [null, 3, 2, 0, 1, 0]);
    assert.deepEqual(bb.diagram?.frets, formatMusic('[A#]x', null, 0).paragraphs[0].lines[0].parts[0].diagram?.frets);
    const transposed = formatMusic('[C]Text', null, 1).paragraphs[0].lines[0].parts[0];
    assert.equal(transposed.chords, 'C#');
    assert.deepEqual(transposed.diagram?.frets, [null, 4, 3, 1, 2, 1]);
});

test('uses chordpro definitions and does not invent diagrams for unknown chords or annotations', () => {
    const result = formatMusic(
        '{define: C base-fret 3 frets x 3 2 0 1 0 fingers x 3 2 0 1 0}\n[C]Text [*Chorus] [C???]?',
        null,
        0,
    );
    const parts = result.paragraphs[0].lines[0].parts;
    assert.equal(parts[0].diagram?.baseFret, 3);
    assert.deepEqual(parts[0].diagram?.frets, [null, 3, 2, 0, 1, 0]);
    assert.deepEqual(parts[0].diagram?.fingers, [null, 3, 2, null, 1, null]);
    assert.equal(parts[1].diagram, null);
    assert.equal(parts[2].diagram, null);
});

test('standard major and minor diagrams contain only their chord tones', () => {
    const names = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
    const tuning = [4, 9, 2, 7, 11, 4];
    for (const [root, name] of names.entries()) {
        for (const minor of [false, true]) {
            const chord = `${name}${minor ? 'm' : ''}`;
            const diagram = formatMusic(`[${chord}]x`, null, 0).paragraphs[0].lines[0].parts[0].diagram;
            assert.ok(diagram, chord);
            const pitches = diagram.frets.flatMap((fret, index) =>
                fret === null
                    ? []
                    : [(tuning[index] + (fret === 0 ? 0 : diagram.baseFret + fret - 1) - root + 12) % 12],
            );
            const expected = [0, minor ? 3 : 4, 7];
            assert.ok(
                expected.every((pitch) => pitches.includes(pitch)),
                chord,
            );
            assert.ok(
                pitches.every((pitch) => expected.includes(pitch)),
                chord,
            );
        }
    }
});

test('hiding guitar diagrams keeps the chord names and lyrics', () => {
    const source = '[C]Test';
    const visible = formatMusic(source, null, 0);
    const hidden = formatMusic(source, null, 0, false);
    assert.ok(visible.paragraphs[0].lines[0].parts[0].diagram);
    const part = hidden.paragraphs[0].lines[0].parts[0];
    assert.equal(part.diagram, null);
    assert.equal(part.chords, 'C');
    assert.equal(hidden.text, visible.text);
});

test('labels uncaptioned choruses once per occurrence, including shorthand and repeats', () => {
    for (const [start, end] of [
        ['start_of_chorus', 'end_of_chorus'],
        ['soc', 'eoc'],
    ]) {
        const source = `{${start}}\n[C]A\n\nB\n{${end}}\n\nC\n\n{chorus}`;
        const result = formatMusic(source, null, 2, false, 'Refrain');
        assert.deepEqual(
            result.paragraphs.map((p) => p.label),
            ['Refrain', null, null, 'Refrain', null],
        );
    }
});
test('keeps explicit chorus titles and leaves verses alone', () => {
    const source = '{start_of_verse}\nA\n{end_of_verse}\n{soc: Hook}\nB\n{eoc}\n{chorus}';
    assert.deepEqual(
        formatMusic(source, null, 0, false, 'Chorus').paragraphs.map((p) => p.label),
        [null, 'Hook', 'Hook'],
    );
});

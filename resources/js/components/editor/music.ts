import { type ChordDefinition, ChordLyricsPair, ChordProParser, Comment, Tag, TextFormatter } from 'chordsheetjs';

export type GuitarChord = { baseFret: number; frets: (number | null)[]; fingers: (number | null)[] };

type DefinitionLookup = { get: (name: string) => ChordDefinition | null };
let defaultDefinitions: DefinitionLookup | null = null;

function sharpEquivalent(chord: string): string {
    const flats: Record<string, string> = { C: 'B', D: 'C#', E: 'D#', F: 'E', G: 'F#', A: 'G#', B: 'A#' };
    return chord
        .replaceAll('♯', '#')
        .replaceAll('♭', 'b')
        .replace(/(^|\/)H(?=$|[m0-9()/])/g, '$1B')
        .replace(/(^|\/)([A-G])b/g, (_, prefix: string, note: string) => `${prefix}${flats[note]}`);
}

function correctBasicChord(name: string, diagram: GuitarChord): GuitarChord {
    const match = /^([A-G]#?)(m?)$/.exec(name);
    if (!match) return diagram;
    const notes: Record<string, number> = {
        C: 0,
        'C#': 1,
        D: 2,
        'D#': 3,
        E: 4,
        F: 5,
        'F#': 6,
        G: 7,
        'G#': 8,
        A: 9,
        'A#': 10,
        B: 11,
    };
    const root = notes[match[1]];
    const intervals = [0, match[2] ? 3 : 4, 7];
    const tuning = [4, 9, 2, 7, 11, 4];
    const sounded = diagram.frets.flatMap((fret, index) =>
        fret === null ? [] : [(tuning[index] + (fret === 0 ? 0 : diagram.baseFret + fret - 1) - root + 12) % 12],
    );
    if (
        intervals.every((interval) => sounded.includes(interval)) &&
        sounded.every((interval) => intervals.includes(interval))
    )
        return diagram;
    if (name === 'C')
        return { baseFret: 1, frets: [null, 3, 2, 0, 1, 0], fingers: [null, null, null, null, null, null] };
    const position = (root - 4 + 12) % 12;
    return {
        baseFret: Math.max(1, position),
        frets: position === 0 ? [0, 2, 2, match[2] ? 0 : 1, 0, 0] : [1, 3, 3, match[2] ? 1 : 2, 1, 1],
        fingers: [null, null, null, null, null, null],
    };
}

export function guitarChord(chord: string, custom?: DefinitionLookup): GuitarChord | null {
    const name = chord.trim();
    if (!name || name.startsWith('*')) return null;
    const sharpName = sharpEquivalent(name);
    const customDefinition = custom?.get(name) ?? custom?.get(sharpName) ?? null;
    let definition = customDefinition;
    if (!definition) {
        defaultDefinitions ??= new ChordProParser().parse('').chordDefinitions.withDefaults();
        definition = defaultDefinitions.get(name) ?? defaultDefinitions.get(sharpName);
    }
    if (definition?.frets.length !== 6) return null;
    const frets = definition.frets.map((fret) =>
        typeof fret === 'number' && Number.isInteger(fret) && fret >= 0 ? fret : null,
    );
    const fingers = frets.map((fret, index) =>
        fret !== null && fret > 0 && Number.isInteger(definition.fingers[index]) && definition.fingers[index] > 0
            ? definition.fingers[index]
            : null,
    );
    const diagram = { baseFret: Math.max(1, definition.baseFret), frets, fingers };
    return customDefinition ? diagram : correctBasicChord(sharpName, diagram);
}

type MusicPart = { id: string; chords: string; lyrics: string; comment: boolean; diagram?: GuitarChord | null };
type MusicLine = { id: string; parts: MusicPart[] };
type MusicParagraph = { id: string; label: string | null; lines: MusicLine[] };

export function formatMusic(
    source: string,
    key: string | null,
    semitones: number,
    showGuitarChords = true,
    chorusLabel?: string,
): { text: string; key: string | null; title: string | null; subtitle: string | null; paragraphs: MusicParagraph[] } {
    let song = new ChordProParser().parse(source);
    if (key) song = song.setKey(key);
    if (semitones !== 0) song = song.transpose(semitones);
    // Label the opening tag before expansion so repeats inherit it and blank lines don't duplicate it.
    if (chorusLabel) {
        for (const line of song.lines) {
            for (const item of line.items) {
                if (item instanceof Tag && item.name === 'start_of_chorus' && !item.label) item.value = chorusLabel;
            }
        }
    }
    const customChords = song.chordDefinitions;
    let id = 0;
    const paragraphs = song.expandedBodyParagraphs
        .map((paragraph) => ({
            id: `p${id++}`,
            label: paragraph.label,
            lines: paragraph.lines
                .map((line) => ({
                    id: `l${id++}`,
                    parts: line.items.flatMap((item): MusicPart[] => {
                        if (item instanceof ChordLyricsPair && item.isRenderable()) {
                            return [
                                {
                                    id: `i${id++}`,
                                    chords: item.chords || item.annotation || '',
                                    diagram:
                                        showGuitarChords && item.chords ? guitarChord(item.chords, customChords) : null,
                                    lyrics: item.lyrics ?? '',
                                    comment: false,
                                },
                            ];
                        }
                        if (item instanceof Tag && item.isComment())
                            return [{ id: `i${id++}`, chords: '', lyrics: item.value, comment: true }];
                        if (item instanceof Comment && item.isRenderable())
                            return [{ id: `i${id++}`, chords: '', lyrics: item.content, comment: true }];
                        return [];
                    }),
                }))
                .filter((line) => line.parts.length > 0),
        }))
        .filter((paragraph) => paragraph.label || paragraph.lines.length > 0);
    return {
        text: new TextFormatter().format(song),
        key: song.key,
        title: song.title,
        subtitle: song.subtitle,
        paragraphs,
    };
}

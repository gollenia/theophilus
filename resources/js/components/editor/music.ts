import { ChordLyricsPair, ChordProParser, Comment, Tag, TextFormatter } from 'chordsheetjs';

type MusicPart = { id: string; chords: string; lyrics: string; comment: boolean };
type MusicLine = { id: string; parts: MusicPart[] };
type MusicParagraph = { id: string; label: string | null; lines: MusicLine[] };

export function formatMusic(
    source: string,
    key: string | null,
    semitones: number,
): { text: string; key: string | null; title: string | null; subtitle: string | null; paragraphs: MusicParagraph[] } {
    let song = new ChordProParser().parse(source);
    if (key) song = song.setKey(key);
    if (semitones !== 0) song = song.transpose(semitones);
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

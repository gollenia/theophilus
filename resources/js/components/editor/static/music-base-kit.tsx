import { createSlatePlugin } from 'platejs';
import { SlateElement, type SlateElementProps } from 'platejs/static';
import { useState } from 'react';
import { formatMusic } from '@/components/editor/music';
import { Button } from '@/components/ui/button';

function MusicBlockStatic(props: SlateElementProps) {
    const [semitones, setSemitones] = useState(0);
    const source = typeof props.element.chordpro === 'string' ? props.element.chordpro : '';
    const key = typeof props.element.musicKey === 'string' ? props.element.musicKey : null;
    let song: ReturnType<typeof formatMusic> | null = null;
    let invalid = false;
    if (source.trim()) {
        try {
            song = formatMusic(source, key, semitones);
        } catch {
            invalid = true;
        }
    }

    return (
        <SlateElement {...props} className="my-3">
            <div className="overflow-hidden rounded-md border border-neutral-300 dark:border-neutral-700">
                {song && (
                    <div className="flex flex-wrap items-center gap-2 border-b border-neutral-300 bg-muted/40 p-2 dark:border-neutral-700 print:hidden">
                        <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            aria-label="Einen Halbton tiefer transponieren"
                            onClick={() => setSemitones((value) => value - 1)}
                        >
                            −
                        </Button>
                        <span className="text-sm" aria-live="polite">
                            {song.key ? `Tonart: ${song.key}` : 'Tonart nicht angegeben'}
                            {semitones !== 0 ? ` (${semitones > 0 ? '+' : ''}${semitones} Halbtöne)` : ''}
                        </span>
                        <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            aria-label="Einen Halbton höher transponieren"
                            onClick={() => setSemitones((value) => value + 1)}
                        >
                            +
                        </Button>
                    </div>
                )}
                <div className="space-y-3 p-3">
                    {invalid ? (
                        <p role="alert" className="text-sm text-destructive">
                            Der ChordPro-Text konnte nicht angezeigt werden.
                        </p>
                    ) : song?.text ? (
                        <div className="space-y-4 overflow-x-auto text-sm">
                            {song.title && <p className="font-semibold">{song.title}</p>}
                            {song.subtitle && <p>{song.subtitle}</p>}
                            {song.paragraphs.map((paragraph) => (
                                <div key={paragraph.id}>
                                    {paragraph.label && <p className="font-medium">{paragraph.label}</p>}
                                    {paragraph.lines.map((line) => {
                                        const hasChords = line.parts.some((part) => part.chords);
                                        return (
                                            <div key={line.id} className="flex w-max whitespace-pre">
                                                {line.parts.map((part) =>
                                                    part.comment ? (
                                                        <span key={part.id} className="italic">
                                                            {part.lyrics}
                                                        </span>
                                                    ) : (
                                                        <span
                                                            key={part.id}
                                                            className="inline-flex flex-col justify-end"
                                                        >
                                                            {hasChords && (
                                                                <strong className="min-h-[1.25em] font-bold">
                                                                    {part.chords || '\u00a0'}
                                                                </strong>
                                                            )}
                                                            <span>{part.lyrics || '\u00a0'}</span>
                                                        </span>
                                                    ),
                                                )}
                                            </div>
                                        );
                                    })}
                                </div>
                            ))}
                        </div>
                    ) : (
                        <p className="text-sm text-muted-foreground">Noch kein Liedtext vorhanden.</p>
                    )}
                </div>
            </div>
            {props.children}
        </SlateElement>
    );
}

export const BaseMusicKit = [
    createSlatePlugin({ key: 'music', node: { isElement: true, isVoid: true } }).withComponent(MusicBlockStatic),
];

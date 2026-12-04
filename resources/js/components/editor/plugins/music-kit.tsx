import { Pencil } from 'lucide-react';
import { createPlatePlugin, PlateElement, type PlateElementProps, useReadOnly } from 'platejs/react';
import { useId, useState } from 'react';
import { formatMusic } from '@/components/editor/music';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';

const keys = [
    'C',
    'Db',
    'D',
    'Eb',
    'E',
    'F',
    'F#',
    'G',
    'Ab',
    'A',
    'Bb',
    'B',
    'Cm',
    'C#m',
    'Dm',
    'Ebm',
    'Em',
    'Fm',
    'F#m',
    'Gm',
    'G#m',
    'Am',
    'Bbm',
    'Bm',
];

function MusicBlock(props: PlateElementProps) {
    const readOnly = useReadOnly();
    const source = typeof props.element.chordpro === 'string' ? props.element.chordpro : '';
    const [editing, setEditing] = useState(!source);
    const [semitones, setSemitones] = useState(0);
    const inputId = useId();
    const keyId = useId();
    const key =
        typeof props.element.musicKey === 'string' && keys.includes(props.element.musicKey)
            ? props.element.musicKey
            : null;
    let preview = '';
    let song: ReturnType<typeof formatMusic> | null = null;
    let displayedKey: string | null = null;
    let invalid = false;
    if (source.trim()) {
        try {
            const formatted = formatMusic(source, key, semitones);
            song = formatted;
            preview = formatted.text;
            displayedKey = formatted.key;
        } catch {
            invalid = true;
        }
    }

    return (
        <PlateElement {...props} className="my-3">
            <div
                contentEditable={false}
                className="overflow-hidden rounded-md border border-neutral-300 dark:border-neutral-700"
            >
                {(readOnly || !editing) && ((!readOnly && !editing) || (source.trim() && !invalid)) && (
                    <div className="flex flex-wrap items-center gap-2 border-b border-neutral-300 bg-muted/40 p-2 dark:border-neutral-700">
                        {source.trim() && !invalid && (
                            <>
                                <Button
                                    type="button"
                                    size="sm"
                                    variant="outline"
                                    aria-label="Einen Halbton tiefer transponieren"
                                    onClick={(event) => {
                                        event.stopPropagation();
                                        setSemitones((value) => value - 1);
                                    }}
                                >
                                    −
                                </Button>
                                <span className="text-sm" aria-live="polite">
                                    {displayedKey ? `Tonart: ${displayedKey}` : 'Tonart nicht angegeben'}
                                    {semitones !== 0 ? ` (${semitones > 0 ? '+' : ''}${semitones} Halbtöne)` : ''}
                                </span>
                                <Button
                                    type="button"
                                    size="sm"
                                    variant="outline"
                                    aria-label="Einen Halbton höher transponieren"
                                    onClick={(event) => {
                                        event.stopPropagation();
                                        setSemitones((value) => value + 1);
                                    }}
                                >
                                    +
                                </Button>
                            </>
                        )}
                        {!readOnly && (
                            <Button
                                type="button"
                                size="icon-sm"
                                variant="ghost"
                                className="ml-auto"
                                aria-label="Musikblock bearbeiten"
                                title="Bearbeiten"
                                onClick={(event) => {
                                    event.stopPropagation();
                                    setEditing(true);
                                }}
                            >
                                <Pencil aria-hidden="true" />
                            </Button>
                        )}
                    </div>
                )}
                <div className="space-y-3 p-3">
                    {!readOnly && editing ? (
                        <div className="space-y-2">
                            <label htmlFor={keyId} className="block text-sm font-medium">
                                Tonart
                            </label>
                            <select
                                id={keyId}
                                value={key ?? ''}
                                className="w-full rounded-md border bg-background p-2 text-sm"
                                onMouseDown={(event) => event.stopPropagation()}
                                onClick={(event) => event.stopPropagation()}
                                onKeyDown={(event) => event.stopPropagation()}
                                onChange={(event) => {
                                    const path = props.editor.api.findPath(props.element);
                                    if (path)
                                        props.editor.tf.setNodes(
                                            { musicKey: event.target.value || null },
                                            { at: path },
                                        );
                                    setSemitones(0);
                                }}
                            >
                                <option value="">Aus ChordPro übernehmen / nicht angegeben</option>
                                {keys.map((item) => (
                                    <option key={item} value={item}>
                                        {item}
                                    </option>
                                ))}
                            </select>
                            <label htmlFor={inputId} className="text-sm font-medium">
                                ChordPro-Text
                            </label>
                            <Textarea
                                id={inputId}
                                value={source}
                                placeholder="[C]Liedtext mit [G]Akkorden"
                                className="min-h-40 font-mono"
                                onMouseDown={(event) => event.stopPropagation()}
                                onClick={(event) => event.stopPropagation()}
                                onKeyDown={(event) => event.stopPropagation()}
                                onChange={(event) => {
                                    const path = props.editor.api.findPath(props.element);
                                    if (path) props.editor.tf.setNodes({ chordpro: event.target.value }, { at: path });
                                }}
                            />
                        </div>
                    ) : invalid ? (
                        <p role="alert" className="text-sm text-destructive">
                            Der ChordPro-Text konnte nicht angezeigt werden.
                        </p>
                    ) : preview && song ? (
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
                    {!readOnly && editing && (
                        <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            onClick={(event) => {
                                event.stopPropagation();
                                setEditing(false);
                            }}
                        >
                            Fertig
                        </Button>
                    )}
                </div>
            </div>
            {props.children}
        </PlateElement>
    );
}

export const MusicKit = [
    createPlatePlugin({ key: 'music', node: { isElement: true, isVoid: true } }).withComponent(MusicBlock),
];

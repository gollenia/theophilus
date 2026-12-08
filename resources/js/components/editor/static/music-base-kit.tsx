import { createSlatePlugin } from 'platejs';
import { SlateElement, type SlateElementProps } from 'platejs/static';
import { useState } from 'react';
import { BlockEditToolbar } from '@/components/editor/block-edit-toolbar';
import { formatMusic } from '@/components/editor/music';
import { MusicSongView } from '@/components/editor/music-song-view';
import { MusicToolbarActions } from '@/components/editor/music-toolbar-actions';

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
            <BlockEditToolbar
                className="overflow-hidden rounded-md border border-neutral-300 dark:border-neutral-700 [&>[data-slot=button-group]]:print:hidden"
                actionLabel="Musikblock-Aktionen"
                actions={
                    song ? (
                        <MusicToolbarActions
                            canTranspose
                            displayedKey={song.key}
                            semitones={semitones}
                            onTranspose={(change) => setSemitones((value) => value + change)}
                        />
                    ) : null
                }
            >
                <div className="space-y-3 p-3">
                    {invalid ? (
                        <p role="alert" className="text-sm text-destructive">
                            Der ChordPro-Text konnte nicht angezeigt werden.
                        </p>
                    ) : song?.text ? (
                        <MusicSongView song={song} />
                    ) : (
                        <p className="text-sm text-muted-foreground">Noch kein Liedtext vorhanden.</p>
                    )}
                </div>
            </BlockEditToolbar>
            {props.children}
        </SlateElement>
    );
}

export const BaseMusicKit = [
    createSlatePlugin({ key: 'music', node: { isElement: true, isVoid: true } }).withComponent(MusicBlockStatic),
];

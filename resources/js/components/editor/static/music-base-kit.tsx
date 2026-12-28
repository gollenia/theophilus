import { createSlatePlugin } from 'platejs';
import { SlateElement, type SlateElementProps } from 'platejs/static';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { BlockEditToolbar } from '@/components/editor/block-edit-toolbar';
import { formatMusic } from '@/components/editor/music';
import { MusicSongView } from '@/components/editor/music-song-view';
import { MusicToolbarActions } from '@/components/editor/music-toolbar-actions';
import { arrangedSource } from '../music-arrangement';

function MusicBlockStatic(props: SlateElementProps) {
    const { t: tEditor } = useTranslation('editor');
    const { t: tSnippet } = useTranslation('snippets');

    const [semitones, setSemitones] = useState(0);
    const source = typeof props.element.chordpro === 'string' ? props.element.chordpro : '';
    const key = typeof props.element.musicKey === 'string' ? props.element.musicKey : null;
    let song: ReturnType<typeof formatMusic> | null = null;
    let invalid = false;
    if (source.trim()) {
        try {
            song = formatMusic(
                arrangedSource(source, props.element.arrangement),
                key,
                semitones,
                props.element.showGuitarChords !== false,
                tSnippet('chorus'),
            );
        } catch {
            invalid = true;
        }
    }

    return (
        <SlateElement {...props} className="my-3">
            <BlockEditToolbar
                data-music-toolbar
                className="overflow-hidden [&>[data-slot=button-group]]:print:hidden"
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
                            {tEditor('couldNotDisplayChordproText')}
                        </p>
                    ) : song?.text ? (
                        <MusicSongView song={song} />
                    ) : (
                        <p className="text-sm text-muted-foreground">{tEditor('noLyricsYet')}</p>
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

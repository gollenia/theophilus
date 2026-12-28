import { createPlatePlugin, PlateElement, type PlateElementProps, useReadOnly } from 'platejs/react';
import { useContext, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { BlockEditToolbar } from '@/components/editor/block-edit-toolbar';
import { formatMusic } from '@/components/editor/music';
import { MusicSongView } from '@/components/editor/music-song-view';
import { MusicToolbarActions } from '@/components/editor/music-toolbar-actions';
import { arrangedSource } from '../music-arrangement';
import { musicKeys } from '../music-keys';
import { SourceContext } from '../source-context';

function MusicBlock(props: PlateElementProps) {
    const { t: tEditor } = useTranslation('editor');
    const { t: tSnippet } = useTranslation('snippets');

    const readOnly = useReadOnly();
    const source = typeof props.element.chordpro === 'string' ? props.element.chordpro : '';
    const selectSource = useContext(SourceContext);
    const [semitones, setSemitones] = useState(0);
    const key =
        typeof props.element.musicKey === 'string' && musicKeys.includes(props.element.musicKey)
            ? props.element.musicKey
            : null;
    const [previousKey, setPreviousKey] = useState(key);
    if (previousKey !== key) {
        setPreviousKey(key);
        setSemitones(0);
    }
    let preview = '';
    let song: ReturnType<typeof formatMusic> | null = null;
    let displayedKey: string | null = null;
    let invalid = false;
    if (source.trim()) {
        try {
            const formatted = formatMusic(
                arrangedSource(source, props.element.arrangement),
                key,
                semitones,
                props.element.showGuitarChords !== false,
                tSnippet('chorus'),
            );
            song = formatted;
            preview = formatted.text;
            displayedKey = formatted.key;
        } catch {
            invalid = true;
        }
    }

    return (
        <PlateElement {...props} className="my-3">
            <BlockEditToolbar
                contentEditable={false}
                className="overflow-hidden [&>[data-slot=button-group]]:print:hidden"
                actionLabel={tEditor('music')}
                actions={
                    (source.trim() && !invalid) || !readOnly ? (
                        <MusicToolbarActions
                            canTranspose={!!source.trim() && !invalid}
                            displayedKey={displayedKey}
                            semitones={semitones}
                            onTranspose={(change) => setSemitones((value) => value + change)}
                            onEdit={
                                !readOnly
                                    ? () => {
                                          const path = props.editor.api.findPath(props.element);
                                          if (path) props.editor.tf.select(path);
                                          selectSource(props.editor, props.element);
                                      }
                                    : undefined
                            }
                        />
                    ) : null
                }
            >
                <div className="space-y-3 p-3">
                    {invalid ? (
                        <p role="alert" className="text-sm text-destructive">
                            {tEditor('couldNotDisplayChordproText')}
                        </p>
                    ) : preview && song ? (
                        <MusicSongView song={song} />
                    ) : (
                        <p className="text-sm text-muted-foreground">{tEditor('noLyricsYet')}</p>
                    )}
                </div>
            </BlockEditToolbar>
            {props.children}
        </PlateElement>
    );
}

export const MusicKit = [
    createPlatePlugin({ key: 'music', node: { isElement: true, isVoid: true } }).withComponent(MusicBlock),
];

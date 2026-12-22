import { createPlatePlugin, PlateElement, type PlateElementProps, useReadOnly } from 'platejs/react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { BlockEditToolbar } from '@/components/editor/block-edit-toolbar';
import { formatMusic } from '@/components/editor/music';
import { MusicEditorDialog, musicKeys } from '@/components/editor/music-editor-dialog';
import { MusicSongView } from '@/components/editor/music-song-view';
import { MusicToolbarActions } from '@/components/editor/music-toolbar-actions';

function MusicBlock(props: PlateElementProps) {
    const { t: tEditor } = useTranslation('editor');

    const readOnly = useReadOnly();
    const source = typeof props.element.chordpro === 'string' ? props.element.chordpro : '';
    const [editing, setEditing] = useState(!source);
    const [semitones, setSemitones] = useState(0);
    const key =
        typeof props.element.musicKey === 'string' && musicKeys.includes(props.element.musicKey)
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
            <BlockEditToolbar
                contentEditable={false}
                className="overflow-hidden [&>[data-slot=button-group]]:print:hidden"
                actionLabel="Musikblock-Aktionen"
                actions={
                    (readOnly || !editing) && ((source.trim() && !invalid) || !readOnly) ? (
                        <MusicToolbarActions
                            canTranspose={!!source.trim() && !invalid}
                            displayedKey={displayedKey}
                            semitones={semitones}
                            onTranspose={(change) => setSemitones((value) => value + change)}
                            onEdit={!readOnly ? () => setEditing(true) : undefined}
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
            {!readOnly && (
                <MusicEditorDialog
                    open={editing}
                    onOpenChange={setEditing}
                    source={source}
                    musicKey={key}
                    onSourceChange={(value) => {
                        const path = props.editor.api.findPath(props.element);
                        if (path) props.editor.tf.setNodes({ chordpro: value }, { at: path });
                    }}
                    onKeyChange={(value) => {
                        const path = props.editor.api.findPath(props.element);
                        if (path) props.editor.tf.setNodes({ musicKey: value }, { at: path });
                        setSemitones(0);
                    }}
                />
            )}
            {props.children}
        </PlateElement>
    );
}

export const MusicKit = [
    createPlatePlugin({ key: 'music', node: { isElement: true, isVoid: true } }).withComponent(MusicBlock),
];

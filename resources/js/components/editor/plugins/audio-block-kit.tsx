import { Pencil } from 'lucide-react';
import type { TElement } from 'platejs';
import { createPlatePlugin, PlateElement, type PlateElementProps, useReadOnly } from 'platejs/react';
import { createContext, useContext } from 'react';
import { useTranslation } from 'react-i18next';
import { AudioPlayer } from '@/components/editor/audio-player';
import { AudioTranscription } from '@/components/editor/audio-transcription';
import { BlockEditToolbar } from '@/components/editor/block-edit-toolbar';
import { ImageContext } from '@/components/editor/plugins/image-kit';
import { Button } from '@/components/ui/button';

export const AudioBlockContext = createContext<(element: TElement) => void>(() => {});
function AudioBlock(props: PlateElementProps) {
    const { t: tEditor } = useTranslation('editor');

    const context = useContext(ImageContext);
    const edit = useContext(AudioBlockContext);
    const readOnly = useReadOnly();
    const element = props.element;
    const player = (
        <AudioPlayer
            framed={!(context && Number(element.file_id) > 0 && typeof element.id === 'string')}
            key={String(element.file_id ?? '')}
            workspace={context?.workspace}
            article={context?.article}
            fileId={Number(element.file_id) || undefined}
            name={typeof element.name === 'string' ? element.name : undefined}
        />
    );
    return (
        <PlateElement {...props} className="my-3">
            <div contentEditable={false}>
                {context && Number(element.file_id) > 0 && typeof element.id === 'string' ? (
                    <AudioTranscription
                        key={`${element.id}:${element.file_id}`}
                        editor={props.editor}
                        workspace={context.workspace}
                        article={context.article}
                        fileId={Number(element.file_id)}
                        blockId={element.id}
                        transcript={typeof element.transcript === 'string' ? element.transcript : undefined}
                        readOnly={readOnly}
                        onEdit={() => edit(element)}
                        onTranscript={(text) => {
                            const path = props.editor.api.findPath(element);
                            if (path) props.editor.tf.setNodes({ transcript: text }, { at: path });
                        }}
                    >
                        {player}
                    </AudioTranscription>
                ) : (
                    <BlockEditToolbar
                        actionLabel="Audioblock-Aktionen"
                        actions={
                            !readOnly && (
                                <Button
                                    type="button"
                                    size="icon-sm"
                                    variant="ghost"
                                    className="size-7"
                                    title={tEditor('changeAudio')}
                                    aria-label={tEditor('changeAudio')}
                                    onMouseDown={(event) => event.preventDefault()}
                                    onClick={() => edit(element)}
                                >
                                    <Pencil />
                                </Button>
                            )
                        }
                    >
                        {player}
                    </BlockEditToolbar>
                )}
            </div>
            {props.children}
        </PlateElement>
    );
}
export const AudioBlockKit = [
    createPlatePlugin({ key: 'audio', node: { isElement: true, isVoid: true } }).withComponent(AudioBlock),
];

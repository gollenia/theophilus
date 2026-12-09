import { Pencil } from 'lucide-react';
import type { TElement } from 'platejs';
import { createPlatePlugin, PlateElement, type PlateElementProps, useReadOnly } from 'platejs/react';
import { createContext, useContext } from 'react';
import { AudioPlayer } from '@/components/editor/audio-player';
import { AudioTranscription } from '@/components/editor/audio-transcription';
import { ImageContext } from '@/components/editor/plugins/image-kit';
import { Button } from '@/components/ui/button';

export const AudioBlockContext = createContext<(element: TElement) => void>(() => {});
function AudioBlock(props: PlateElementProps) {
    const context = useContext(ImageContext);
    const edit = useContext(AudioBlockContext);
    const readOnly = useReadOnly();
    const element = props.element;
    return (
        <PlateElement {...props} className="my-3">
            <div contentEditable={false} className="group/audio relative">
                <AudioPlayer
                    key={String(element.file_id ?? '')}
                    workspace={context?.workspace}
                    article={context?.article}
                    fileId={Number(element.file_id) || undefined}
                    name={typeof element.name === 'string' ? element.name : undefined}
                />
                {context && Number(element.file_id) > 0 && typeof element.id === 'string' && (
                    <AudioTranscription
                        key={`${element.id}:${element.file_id}`}
                        workspace={context.workspace}
                        article={context.article}
                        fileId={Number(element.file_id)}
                        blockId={element.id}
                        transcript={typeof element.transcript === 'string' ? element.transcript : undefined}
                        readOnly={readOnly}
                        onTranscript={(text) => {
                            const path = props.editor.api.findPath(element);
                            if (path) props.editor.tf.setNodes({ transcript: text }, { at: path });
                        }}
                    />
                )}
                {!readOnly && (
                    <Button
                        type="button"
                        size="icon-sm"
                        variant="ghost"
                        title="Audio ändern"
                        aria-label="Audio ändern"
                        className="absolute top-1 right-1 bg-background opacity-0 focus-visible:opacity-100 group-hover/audio:opacity-100"
                        onMouseDown={(event) => event.preventDefault()}
                        onClick={() => edit(element)}
                    >
                        <Pencil />
                    </Button>
                )}
            </div>
            {props.children}
        </PlateElement>
    );
}
export const AudioBlockKit = [
    createPlatePlugin({ key: 'audio', node: { isElement: true, isVoid: true } }).withComponent(AudioBlock),
];

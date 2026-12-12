import { createSlatePlugin } from 'platejs';
import { SlateElement, type SlateElementProps } from 'platejs/static';
import { useContext } from 'react';
import { AudioPlayer } from '@/components/editor/audio-player';
import { AudioTranscriptText } from '@/components/editor/audio-transcription';
import { StaticImageContext } from '@/components/editor/static/image-base-kit';
import { file as sharedFile } from '@/routes/shared-pages';

function AudioBlockStatic(props: SlateElementProps) {
    const context = useContext(StaticImageContext);
    const element = props.element;
    return (
        <SlateElement {...props} className="my-3">
            <div className="rounded-xl border border-neutral-300 bg-background dark:border-neutral-700">
                <AudioPlayer
                    framed={false}
                    workspace={context?.workspace}
                    article={context?.article}
                    fileId={Number(element.file_id) || undefined}
                    name={typeof element.name === 'string' ? element.name : undefined}
                    url={
                        context?.publicToken && Number(element.file_id)
                            ? sharedFile.url(
                                  { token: context.publicToken, workspaceFile: Number(element.file_id) },
                                  { query: { audio: 1 } },
                              )
                            : undefined
                    }
                />
                {typeof element.transcript === 'string' && <AudioTranscriptText text={element.transcript} />}
            </div>
            {props.children}
        </SlateElement>
    );
}
export const BaseAudioBlockKit = [
    createSlatePlugin({ key: 'audio', node: { isElement: true, isVoid: true } }).withComponent(AudioBlockStatic),
];

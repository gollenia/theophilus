import { createSlatePlugin } from 'platejs';
import { SlateElement, type SlateElementProps } from 'platejs/static';
import { useContext } from 'react';
import { AudioPlayer } from '@/components/editor/audio-player';
import { AudioTranscriptText } from '@/components/editor/audio-transcription';
import { StaticImageContext } from '@/components/editor/static/image-base-kit';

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

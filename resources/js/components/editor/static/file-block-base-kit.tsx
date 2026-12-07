import { createSlatePlugin } from 'platejs';
import { SlateElement, type SlateElementProps } from 'platejs/static';
import { useContext } from 'react';
import { FileDownload } from '@/components/editor/file-download';
import { StaticImageContext } from '@/components/editor/static/image-base-kit';

function FileBlockStatic(props: SlateElementProps) {
    const context = useContext(StaticImageContext);
    const element = props.element;
    return (
        <SlateElement {...props} className="my-3">
            <FileDownload
                workspace={context?.workspace}
                article={context?.article}
                fileId={Number(element.file_id)}
                name={typeof element.name === 'string' ? element.name : 'Datei'}
                size={typeof element.size === 'number' ? element.size : undefined}
            />
            {props.children}
        </SlateElement>
    );
}
export const BaseFileBlockKit = [
    createSlatePlugin({ key: 'file', node: { isElement: true, isVoid: true } }).withComponent(FileBlockStatic),
];

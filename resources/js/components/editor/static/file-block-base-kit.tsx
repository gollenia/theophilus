import { createSlatePlugin } from 'platejs';
import { SlateElement, type SlateElementProps } from 'platejs/static';
import { useContext } from 'react';
import { useTranslation } from 'react-i18next';
import { FileDownload } from '@/components/editor/file-download';
import { StaticImageContext } from '@/components/editor/static/image-base-kit';
import { file as sharedFile } from '@/routes/shared-pages';

function FileBlockStatic(props: SlateElementProps) {
    const { t: tEditor } = useTranslation('editor');

    const context = useContext(StaticImageContext);
    const element = props.element;
    return (
        <SlateElement {...props} className="my-3">
            <FileDownload
                workspace={context?.workspace}
                article={context?.article}
                fileId={Number(element.file_id)}
                name={typeof element.name === 'string' ? element.name : tEditor('file')}
                size={typeof element.size === 'number' ? element.size : undefined}
                url={
                    context?.publicToken
                        ? sharedFile.url({ token: context.publicToken, workspaceFile: Number(element.file_id) })
                        : undefined
                }
            />
            {props.children}
        </SlateElement>
    );
}
export const BaseFileBlockKit = [
    createSlatePlugin({ key: 'file', node: { isElement: true, isVoid: true } }).withComponent(FileBlockStatic),
];

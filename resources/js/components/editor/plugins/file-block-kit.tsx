import { Pencil } from 'lucide-react';
import type { TElement } from 'platejs';
import { createPlatePlugin, PlateElement, type PlateElementProps, useReadOnly } from 'platejs/react';
import { createContext, useContext } from 'react';
import { useTranslation } from 'react-i18next';
import { FileDownload } from '@/components/editor/file-download';
import { ImageContext } from '@/components/editor/plugins/image-kit';
import { Button } from '@/components/ui/button';

export const FileBlockContext = createContext<(element: TElement) => void>(() => {});
function FileBlock(props: PlateElementProps) {
    const { t: tEditor } = useTranslation('editor');

    const context = useContext(ImageContext);
    const edit = useContext(FileBlockContext);
    const readOnly = useReadOnly();
    const element = props.element;
    return (
        <PlateElement {...props} className="my-3">
            <div contentEditable={false} className="group/file relative pr-0">
                <FileDownload
                    workspace={context?.workspace}
                    article={context?.article}
                    fileId={Number(element.file_id)}
                    name={typeof element.name === 'string' ? element.name : tEditor('file')}
                    size={typeof element.size === 'number' ? element.size : undefined}
                />
                {!readOnly && (
                    <Button
                        type="button"
                        size="icon-sm"
                        variant="ghost"
                        title={tEditor('changeFile')}
                        aria-label={tEditor('changeFile')}
                        className="absolute top-2 right-10 bg-background opacity-0 focus-visible:opacity-100 group-hover/file:opacity-100"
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
export const FileBlockKit = [
    createPlatePlugin({ key: 'file', node: { isElement: true, isVoid: true } }).withComponent(FileBlock),
];

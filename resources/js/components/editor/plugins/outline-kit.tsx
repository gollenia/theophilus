import { Pencil } from 'lucide-react';

import { createPlatePlugin, PlateElement, type PlateElementProps, useReadOnly } from 'platejs/react';
import { useContext } from 'react';
import { useTranslation } from 'react-i18next';
import { BlockEditToolbar } from '@/components/editor/block-edit-toolbar';
import { OutlinePreview } from '@/components/editor/outline/preview';
import { Button } from '@/components/ui/button';

import { SourceContext } from '../source-context';

function OutlineBlock(props: PlateElementProps) {
    const { t: tEditor } = useTranslation('editor');

    const readOnly = useReadOnly();
    const selectOutline = useContext(SourceContext);
    const preview = <OutlinePreview element={props.element} />;

    function select() {
        const path = props.editor.api.findPath(props.element);
        if (path) props.editor.tf.select(path);
        selectOutline(props.editor, props.element);
    }

    return (
        <PlateElement {...props} className="my-3">
            <div contentEditable={false}>
                {readOnly ? (
                    preview
                ) : (
                    <BlockEditToolbar
                        actionLabel={tEditor('outlineBlock')}
                        actions={
                            <Button
                                type="button"
                                size="icon-sm"
                                variant="ghost"
                                aria-label={tEditor('outlineEdit')}
                                title={tEditor('outlineEdit')}
                                className="size-7"
                                onMouseDown={(event) => event.preventDefault()}
                                onClick={select}
                            >
                                <Pencil />
                            </Button>
                        }
                    >
                        {preview}
                    </BlockEditToolbar>
                )}
            </div>
            {props.children}
        </PlateElement>
    );
}

export const OutlineKit = [
    createPlatePlugin({ key: 'outline', node: { isElement: true, isVoid: true } }).withComponent(OutlineBlock),
];

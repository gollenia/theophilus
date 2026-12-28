import { Pencil } from 'lucide-react';
import type { TElement } from 'platejs';
import { createPlatePlugin, type PlateEditor, PlateElement, type PlateElementProps, useReadOnly } from 'platejs/react';
import { createContext, useContext } from 'react';
import { useTranslation } from 'react-i18next';
import { BlockEditToolbar } from '@/components/editor/block-edit-toolbar';
import { PropertyBlockContent, PropertyBlockDataContext } from '@/components/editor/property-block';
import { Button } from '@/components/ui/button';

export const PropertyBlockContext = createContext<(editor: PlateEditor, element: TElement) => void>(() => {});

function PropertyBlock(props: PlateElementProps) {
    const { t: tEditor } = useTranslation('editor');

    const data = useContext(PropertyBlockDataContext);
    const readOnly = useReadOnly() || (data && 'shared' in data && data.shared);
    const selectProperty = useContext(PropertyBlockContext);
    return (
        <PlateElement {...props} className="my-3">
            <div contentEditable={false}>
                {readOnly ? (
                    <PropertyBlockContent element={props.element} />
                ) : (
                    <BlockEditToolbar
                        actionLabel="Property-Block-Aktionen"
                        actions={
                            <Button
                                type="button"
                                size="icon-sm"
                                variant="ghost"
                                className="size-7"
                                aria-label={tEditor('editPropertyInInspector')}
                                title={tEditor('editInInspector')}
                                onMouseDown={(event) => event.preventDefault()}
                                onClick={() => {
                                    const path = props.editor.api.findPath(props.element);
                                    if (path) props.editor.tf.select(path);
                                    selectProperty(props.editor, props.element);
                                }}
                            >
                                <Pencil />
                            </Button>
                        }
                    >
                        <PropertyBlockContent element={props.element} editing />
                    </BlockEditToolbar>
                )}
            </div>
            {props.children}
        </PlateElement>
    );
}

export const PropertyBlockKit = [
    createPlatePlugin({ key: 'property_block', node: { isElement: true, isVoid: true } }).withComponent(PropertyBlock),
];

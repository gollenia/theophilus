import { Pencil } from 'lucide-react';
import type { TElement } from 'platejs';
import { createPlatePlugin, type PlateEditor, PlateElement, type PlateElementProps, useReadOnly } from 'platejs/react';
import { createContext, useContext } from 'react';
import { useTranslation } from 'react-i18next';
import { BlockEditToolbar } from '@/components/editor/block-edit-toolbar';
import { MermaidPreview } from '@/components/editor/mermaid-preview';
import { Button } from '@/components/ui/button';

export const MERMAID_EXAMPLE = 'flowchart LR\n    A[Start] --> B[Schritt]\n    B --> C[Ziel]';
export const MermaidContext = createContext<(editor: PlateEditor, element: TElement) => void>(() => {});

function MermaidBlock(props: PlateElementProps) {
    const { t: tEditor } = useTranslation('editor');

    const readOnly = useReadOnly();
    const selectMermaid = useContext(MermaidContext);
    const source = typeof props.element.source === 'string' ? props.element.source : '';
    const preview = <MermaidPreview source={source} look={props.element.look} theme={props.element.theme} />;

    function select() {
        const path = props.editor.api.findPath(props.element);
        if (path) props.editor.tf.select(path);
        selectMermaid(props.editor, props.element);
    }

    return (
        <PlateElement {...props} className="my-3">
            <div contentEditable={false}>
                {readOnly ? (
                    preview
                ) : (
                    <BlockEditToolbar
                        actionLabel="Mermaid-Diagramm-Aktionen"
                        actions={
                            <Button
                                type="button"
                                size="icon-sm"
                                variant="ghost"
                                aria-label={tEditor('editMermaidDiagramInInspector')}
                                title={tEditor('editInInspector')}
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

export const MermaidKit = [
    createPlatePlugin({ key: 'mermaid', node: { isElement: true, isVoid: true } }).withComponent(MermaidBlock),
];

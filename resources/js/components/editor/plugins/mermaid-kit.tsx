import { Pencil } from 'lucide-react';

import { createPlatePlugin, PlateElement, type PlateElementProps, useReadOnly } from 'platejs/react';
import { useContext } from 'react';
import { useTranslation } from 'react-i18next';
import { BlockEditToolbar } from '@/components/editor/block-edit-toolbar';
import { MermaidPreview } from '@/components/editor/mermaid-preview';
import { Button } from '@/components/ui/button';

import { SourceContext } from '../source-context';

export const MERMAID_EXAMPLE = 'flowchart LR\n    A[Start] --> B[Schritt]\n    B --> C[Ziel]';

function MermaidBlock(props: PlateElementProps) {
    const { t: tEditor } = useTranslation('editor');

    const readOnly = useReadOnly();
    const selectMermaid = useContext(SourceContext);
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
                        actionLabel={tEditor('mermaidDiagram')}
                        actions={
                            <Button
                                type="button"
                                size="icon-sm"
                                variant="ghost"
                                aria-label={tEditor('editMermaidDiagram')}
                                title={tEditor('editMermaidDiagram')}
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

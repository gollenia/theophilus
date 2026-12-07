import { Pencil } from 'lucide-react';
import type { TElement } from 'platejs';
import { createPlatePlugin, type PlateEditor, PlateElement, type PlateElementProps, useReadOnly } from 'platejs/react';
import { createContext, useContext } from 'react';
import { MermaidPreview } from '@/components/editor/mermaid-preview';
import { Button } from '@/components/ui/button';

export const MERMAID_EXAMPLE = 'flowchart LR\n    A[Start] --> B[Schritt]\n    B --> C[Ziel]';
export const MermaidContext = createContext<(editor: PlateEditor, element: TElement) => void>(() => {});

function MermaidBlock(props: PlateElementProps) {
    const readOnly = useReadOnly();
    const selectMermaid = useContext(MermaidContext);
    const source = typeof props.element.source === 'string' ? props.element.source : '';

    function select() {
        const path = props.editor.api.findPath(props.element);
        if (path) props.editor.tf.select(path);
        selectMermaid(props.editor, props.element);
    }

    return (
        <PlateElement {...props} className="my-3">
            <div contentEditable={false}>
                <div className="group/mermaid relative">
                    <MermaidPreview source={source} look={props.element.look} theme={props.element.theme} />
                    {!readOnly && (
                        <Button
                            type="button"
                            size="icon-sm"
                            variant="ghost"
                            aria-label="Mermaid-Diagramm im Inspektor bearbeiten"
                            title="Im Inspektor bearbeiten"
                            className="absolute top-0 right-0 bg-background/80 opacity-0 focus-visible:opacity-100 group-hover/mermaid:opacity-100"
                            onMouseDown={(event) => event.preventDefault()}
                            onClick={select}
                        >
                            <Pencil />
                        </Button>
                    )}
                </div>
            </div>
            {props.children}
        </PlateElement>
    );
}

export const MermaidKit = [
    createPlatePlugin({ key: 'mermaid', node: { isElement: true, isVoid: true } }).withComponent(MermaidBlock),
];

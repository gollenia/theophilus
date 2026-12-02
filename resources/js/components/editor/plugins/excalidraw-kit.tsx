import type { ExcalidrawProps } from '@excalidraw/excalidraw/types';
import type { TExcalidrawElement } from '@platejs/excalidraw';
import { ExcalidrawPlugin, useExcalidrawElement } from '@platejs/excalidraw/react';
import { PlateElement, type PlateElementProps, useReadOnly } from 'platejs/react';
import { useRef } from 'react';
import '@excalidraw/excalidraw/index.css';

function ExcalidrawElement(props: PlateElementProps<TExcalidrawElement>) {
    const readOnly = useReadOnly();
    const { Excalidraw, excalidrawProps } = useExcalidrawElement({ element: props.element });
    const lastSaved = useRef('');
    const data = props.element.data as
        | (NonNullable<TExcalidrawElement['data']> & { files?: unknown })
        | null
        | undefined;
    const onChange: NonNullable<ExcalidrawProps['onChange']> = (elements, state, files) => {
        if (readOnly) return;
        const next = {
            elements,
            state: { viewBackgroundColor: state.viewBackgroundColor, gridSize: state.gridSize },
            files,
        };
        const serialized = JSON.stringify(next);
        if (serialized === lastSaved.current) return;
        const path = props.editor.api.findPath(props.element);
        if (!path) return;
        lastSaved.current = serialized;
        props.editor.tf.setNodes({ data: JSON.parse(serialized) }, { at: path });
    };

    return (
        <PlateElement {...props} className="my-3">
            <div contentEditable={false} className="h-[500px] w-full overflow-hidden rounded-md border">
                {Excalidraw ? (
                    <Excalidraw
                        {...excalidrawProps}
                        initialData={{ ...(excalidrawProps.initialData as object), files: data?.files }}
                        onChange={onChange}
                        viewModeEnabled={readOnly}
                    />
                ) : (
                    <p className="p-4 text-sm text-muted-foreground">Zeichenfläche wird geladen …</p>
                )}
            </div>
            {props.children}
        </PlateElement>
    );
}

export const ExcalidrawKit = [ExcalidrawPlugin.withComponent(ExcalidrawElement)];

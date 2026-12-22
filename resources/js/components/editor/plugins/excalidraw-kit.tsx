import type { ExcalidrawProps } from '@excalidraw/excalidraw/types';
import type { TExcalidrawElement } from '@platejs/excalidraw';
import { ExcalidrawPlugin } from '@platejs/excalidraw/react';
import { PlateElement, type PlateElementProps, useReadOnly } from 'platejs/react';
import { type ComponentType, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import '@excalidraw/excalidraw/index.css';

function ExcalidrawElement(props: PlateElementProps<TExcalidrawElement>) {
    const { t: tEditor } = useTranslation('editor');

    const readOnly = useReadOnly();
    const [Excalidraw, setExcalidraw] = useState<ComponentType<ExcalidrawProps> | null>(null);
    const [loadFailed, setLoadFailed] = useState(false);
    const lastSaved = useRef('');
    const data = props.element.data as
        | (NonNullable<TExcalidrawElement['data']> & { files?: unknown })
        | null
        | undefined;
    useEffect(() => {
        let mounted = true;
        import('@excalidraw/excalidraw')
            .then(({ Excalidraw: component }) => {
                if (mounted) setExcalidraw(() => component);
            })
            .catch((error: unknown) => {
                console.error('Die Zeichenfläche konnte nicht geladen werden:', error);
                if (mounted) setLoadFailed(true);
            });
        return () => {
            mounted = false;
        };
    }, []);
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
            <div
                contentEditable={false}
                className="h-[500px] w-full overflow-hidden rounded-md border border-neutral-300 dark:border-neutral-700"
            >
                {Excalidraw ? (
                    <Excalidraw
                        autoFocus={false}
                        initialData={
                            {
                                elements: data?.elements ?? [],
                                appState: data?.state,
                                files: data?.files,
                                scrollToContent: true,
                            } as ExcalidrawProps['initialData']
                        }
                        onChange={onChange}
                        viewModeEnabled={readOnly}
                    />
                ) : loadFailed ? (
                    <p role="alert" className="p-4 text-sm text-muted-foreground">
                        {tEditor('canvasLoadFailed')}
                    </p>
                ) : (
                    <p className="p-4 text-sm text-muted-foreground">{tEditor('loadingCanvas')}</p>
                )}
            </div>
            {props.children}
        </PlateElement>
    );
}

export const ExcalidrawKit = [ExcalidrawPlugin.withComponent(ExcalidrawElement)];

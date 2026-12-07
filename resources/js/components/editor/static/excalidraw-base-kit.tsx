import type { BinaryFiles } from '@excalidraw/excalidraw/types';
import { BaseExcalidrawPlugin, type TExcalidrawElement } from '@platejs/excalidraw';
import { SlateElement, type SlateElementProps } from 'platejs/static';
import { useEffect, useRef, useState } from 'react';

function ExcalidrawStatic(props: SlateElementProps<TExcalidrawElement>) {
    const container = useRef<HTMLDivElement>(null);
    const [status, setStatus] = useState<'loading' | 'empty' | 'ready' | 'error'>('loading');
    const data = props.element.data as
        | (NonNullable<TExcalidrawElement['data']> & { files?: BinaryFiles })
        | null
        | undefined;
    useEffect(() => {
        let active = true;
        setStatus('loading');
        async function render() {
            try {
                const { exportToSvg, restoreElements } = await import('@excalidraw/excalidraw');
                const elements = restoreElements(
                    (data?.elements ?? []) as Parameters<typeof restoreElements>[0],
                    null,
                ).filter((element) => !element.isDeleted);
                if (!active) return;
                if (!elements.length) {
                    setStatus('empty');
                    return;
                }
                const svg = await exportToSvg({ elements, appState: data?.state ?? {}, files: data?.files ?? null });
                if (!active) return;
                svg.style.maxWidth = '100%';
                svg.style.height = 'auto';
                container.current?.replaceChildren(svg);
                setStatus('ready');
            } catch {
                if (active) setStatus('error');
            }
        }
        void render();
        return () => {
            active = false;
        };
    }, [data]);
    return (
        <SlateElement {...props} className="my-3">
            <div ref={container} role="img" aria-label="Zeichnung" />
            {status !== 'ready' && (
                <p
                    className="text-sm text-muted-foreground"
                    role={status === 'error' ? 'alert' : status === 'loading' ? 'status' : undefined}
                    data-print-loading={status === 'loading' ? '' : undefined}
                >
                    {status === 'loading'
                        ? 'Zeichnung wird geladen …'
                        : status === 'empty'
                          ? 'Noch keine Zeichnung vorhanden.'
                          : 'Zeichnung konnte nicht angezeigt werden.'}
                </p>
            )}
            {props.children}
        </SlateElement>
    );
}

export const BaseExcalidrawKit = [BaseExcalidrawPlugin.withComponent(ExcalidrawStatic)];

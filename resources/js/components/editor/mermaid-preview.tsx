import { useEffect, useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { getMermaidLook } from '@/components/editor/mermaid-look';
import { getMermaidTheme, type MermaidTheme } from '@/components/editor/mermaid-theme';

let renderQueue: Promise<void> = Promise.resolve();

async function renderDiagram(
    id: string,
    source: string,
    dark: boolean,
    look: ReturnType<typeof getMermaidLook>,
    selectedTheme: MermaidTheme,
): Promise<string> {
    const render = renderQueue.then(async () => {
        const { default: mermaid } = await import('mermaid');
        const theme =
            selectedTheme === 'auto'
                ? look === 'neo'
                    ? dark
                        ? 'neo-dark'
                        : 'neo'
                    : dark
                      ? 'dark'
                      : 'default'
                : selectedTheme;
        mermaid.initialize({ startOnLoad: false, securityLevel: 'strict', theme, look, handDrawnSeed: 1 });
        await mermaid.parse(source);
        const container = document.createElement('div');
        container.style.cssText = 'position:fixed;left:-10000px;top:0;visibility:hidden';
        document.body.appendChild(container);
        try {
            const result = await mermaid.render(id, source, container);
            return result.svg;
        } finally {
            container.remove();
        }
    });
    renderQueue = render.then(
        () => undefined,
        () => undefined,
    );
    return render;
}

export function MermaidPreview({
    source,
    look: selectedLook,
    theme: themeValue,
}: {
    source: string;
    look?: unknown;
    theme?: unknown;
}) {
    const { t: tEditor } = useTranslation('editor');

    const look = getMermaidLook(selectedLook);
    const theme = getMermaidTheme(themeValue);
    const id = `mermaid-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
    const [dark, setDark] = useState(
        () => typeof document !== 'undefined' && document.documentElement.classList.contains('dark'),
    );
    const [result, setResult] = useState<{ svg: string; error: boolean } | null>(null);

    useEffect(() => {
        const observer = new MutationObserver(() => setDark(document.documentElement.classList.contains('dark')));
        observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
        return () => observer.disconnect();
    }, []);

    useEffect(() => {
        let active = true;
        const timer = window.setTimeout(() => {
            if (!source.trim()) {
                setResult({ svg: '', error: true });
                return;
            }
            renderDiagram(id, source, dark, look, theme)
                .then((svg) => {
                    if (active) setResult({ svg, error: false });
                })
                .catch(() => {
                    if (active) setResult((previous) => ({ svg: previous?.svg ?? '', error: true }));
                });
        }, 250);
        return () => {
            active = false;
            window.clearTimeout(timer);
        };
    }, [id, source, dark, look, theme]);

    return (
        <div className="space-y-2">
            {result?.svg && (
                <div className="overflow-x-auto">
                    <img
                        alt={tEditor('mermaidDiagram')}
                        src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(result.svg)}`}
                        className="max-w-none"
                    />
                </div>
            )}
            {result?.error ? (
                <p role="alert" className="text-sm text-destructive">
                    {tEditor('diagramRenderFailed')}
                </p>
            ) : !result ? (
                <p role="status" data-print-loading className="text-sm text-muted-foreground">
                    {tEditor('loadingDiagram')}
                </p>
            ) : null}
        </div>
    );
}

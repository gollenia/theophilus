import { Head, router } from '@inertiajs/react';
import type { Value } from 'platejs';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { type DocumentFont, documentFontClasses } from '@/components/article/documentFont';
import { getPrintReadiness } from '@/components/editor/print-readiness';
import { type PropertyBlockData, PropertyBlockDataContext } from '@/components/editor/property-block';
import { StaticImageContext } from '@/components/editor/static/image-base-kit';
import { StaticContent } from '@/components/editor/static/presentation';
import { TagProvider } from '@/components/tags/tags';
import { Button } from '@/components/ui/button';
import type { WorkspaceSummary } from '@/components/workspace/types';
import { show as showArticle } from '@/routes/articles';

export default function PrintArticle({
    workspace,
    article,
    content,
    fontFamily,
    propertyInspector,
}: {
    workspace: WorkspaceSummary;
    article: { id: number; title: string };
    content: Value;
    fontFamily: DocumentFont;
    propertyInspector: PropertyBlockData;
}) {
    const { t: tEditor } = useTranslation('editor');

    const root = useRef<HTMLElement>(null);
    const [fontsReady, setFontsReady] = useState(false);
    const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');

    const closePreview = useCallback(() => {
        const returnTo = new URLSearchParams(window.location.search).get('return_to');
        if (returnTo?.startsWith('/')) {
            try {
                const url = new URL(returnTo, window.location.origin);
                if (url.origin === window.location.origin) {
                    router.visit(url.pathname + url.search + url.hash);
                    return;
                }
            } catch {
                // Fall back to the document if the return URL is invalid.
            }
        }
        router.visit(showArticle.url({ workspace: workspace.slug, article: article.id }));
    }, [workspace.slug, article.id]);

    useEffect(() => {
        function handleEscape(event: KeyboardEvent) {
            if (event.key !== 'Escape' || event.defaultPrevented || event.isComposing) return;
            closePreview();
        }
        window.addEventListener('keydown', handleEscape);
        return () => window.removeEventListener('keydown', handleEscape);
    }, [closePreview]);

    useEffect(() => {
        let active = true;
        void document.fonts.ready.then(() => {
            if (active) setFontsReady(true);
        });
        return () => {
            active = false;
        };
    }, []);
    useEffect(() => {
        const element = root.current;
        if (!element) return;
        function check() {
            if (!element) return;
            setState(getPrintReadiness(element, fontsReady));
        }
        const observer = new MutationObserver(check);
        observer.observe(element, { childList: true, subtree: true, attributes: true });
        element.addEventListener('load', check, true);
        element.addEventListener('error', check, true);
        check();
        return () => {
            observer.disconnect();
            element.removeEventListener('load', check, true);
            element.removeEventListener('error', check, true);
        };
    }, [fontsReady]);

    return (
        <>
            <Head title={article.title || tEditor('document')} />
            <style>{`
                @media print {
                    @page { margin: 16mm; }
                    html.dark { --background: #fff; --foreground: #111; --card: #fff; --card-foreground: #111; --popover: #fff; --popover-foreground: #111; --muted: #f3f3f3; --muted-foreground: #555; --border: #ccc; --primary: #111; --primary-foreground: #fff; --accent: #eee; --accent-foreground: #111; color-scheme: light; }
                    .print-toolbar { display: none !important; }
                    .print-document { max-width: none !important; padding: 0 !important; color: #111; background: #fff; }
                    .print-document * { overflow: visible !important; }
                    .print-document img, .print-document svg { max-width: 100% !important; height: auto; }
                    .print-document table { max-width: 100%; }
                    .print-document figure, .print-document tr { break-inside: avoid; }
                }
            `}</style>
            <div className="print-toolbar sticky top-0 z-10 flex flex-wrap items-center gap-3 border-b bg-background px-6 py-3">
                <Button type="button" variant="outline" onClick={closePreview}>
                    {tEditor('back')}
                </Button>
                <Button type="button" disabled={state !== 'ready'} onClick={() => window.print()}>
                    {tEditor('print')}
                </Button>
                <p className="text-sm text-muted-foreground" role={state === 'error' ? 'alert' : 'status'}>
                    {state === 'loading'
                        ? tEditor('preparingDocumentForPrinting')
                        : state === 'error'
                          ? tEditor('couldNotLoadSomeContentReload')
                          : tEditor('printPdfHint')}
                </p>
            </div>
            <main
                ref={root}
                className={`print-document mx-auto max-w-3xl px-6 py-12 sm:px-10 ${documentFontClasses[fontFamily]}`}
            >
                <h1 className="mb-6 text-3xl font-semibold">{article.title || tEditor('unnamed')}</h1>
                <StaticImageContext.Provider value={{ workspace, article, original: true }}>
                    <PropertyBlockDataContext.Provider
                        value={
                            propertyInspector
                                ? {
                                      ...propertyInspector,
                                      workspace: propertyInspector.shared ? undefined : workspace.slug,
                                      entry: {
                                          ...propertyInspector.entry,
                                          document: {
                                              content,
                                              updated_at: propertyInspector.entry.document?.updated_at ?? null,
                                          },
                                      },
                                  }
                                : null
                        }
                    >
                        <TagProvider
                            active={
                                !propertyInspector?.shared &&
                                !!propertyInspector?.properties.some((p) => p.type === 'tags')
                            }
                            workspaceId={workspace.id}
                        >
                            <StaticContent value={content} />
                        </TagProvider>
                    </PropertyBlockDataContext.Provider>
                </StaticImageContext.Provider>
            </main>
        </>
    );
}

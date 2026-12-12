import type { Value } from 'platejs';
import { useEffect, useRef } from 'react';
import { toast } from 'sonner';
import { type DocumentFont, documentFontClasses } from '@/components/article/documentFont';
import { makePdfSnapshot } from '@/components/editor/pdf-export-snapshot';
import { getPrintReadiness } from '@/components/editor/print-readiness';
import { StaticImageContext } from '@/components/editor/static/image-base-kit';
import { PdfExportContext, StaticContent } from '@/components/editor/static/presentation';
import { settleChart } from '@/components/ui/charts/core/export/settle';
import type { WorkspaceSummary } from '@/components/workspace/types';
import { pdf } from '@/routes/articles';

function waitForContent(root: HTMLElement, signal: AbortSignal): Promise<void> {
    return new Promise((resolve, reject) => {
        let fontsReady = false;
        let finished = false;
        function finish(error?: Error) {
            if (finished) return;
            finished = true;
            observer.disconnect();
            root.removeEventListener('load', check, true);
            root.removeEventListener('error', check, true);
            signal.removeEventListener('abort', abort);
            if (error) reject(error);
            else resolve();
        }
        function abort() {
            finish(new Error('Die PDF-Aufbereitung wurde abgebrochen oder hat zu lange gedauert.'));
        }
        function check() {
            const state = getPrintReadiness(root, fontsReady);
            if (state === 'error') finish(new Error('Ein Inhalt konnte für den PDF-Export nicht geladen werden.'));
            if (state === 'ready') finish();
        }
        const observer = new MutationObserver(check);
        observer.observe(root, { childList: true, subtree: true, attributes: true });
        root.addEventListener('load', check, true);
        root.addEventListener('error', check, true);
        signal.addEventListener('abort', abort, { once: true });
        if (signal.aborted) {
            abort();
            return;
        }
        void document.fonts.ready.then(
            () => {
                fontsReady = true;
                check();
            },
            () => finish(new Error('Die Schriften konnten nicht geladen werden.')),
        );
        check();
    });
}

type Props = {
    value: Value;
    fontFamily: DocumentFont;
    article: { id: number; title: string };
    workspace: WorkspaceSummary;
    onFinish: () => void;
};

export function PdfExport({ value, fontFamily, article, workspace, onFinish }: Props) {
    const root = useRef<HTMLElement>(null);
    const initial = useRef({ article, workspace, onFinish });
    useEffect(() => {
        const target = root.current;
        if (!target) return;
        const { article: currentArticle, workspace: currentWorkspace, onFinish: done } = initial.current;
        const controller = new AbortController();
        let active = true;
        let finished = false;
        const notice = toast.loading('PDF wird erstellt …');
        const timeout = window.setTimeout(() => controller.abort(), 90000);
        void (async () => {
            try {
                await waitForContent(target, controller.signal);
                await settleChart(target);
                const html = await makePdfSnapshot(target, controller.signal);
                const response = await fetch(
                    pdf.url({ workspace: currentWorkspace.slug, article: currentArticle.id }),
                    {
                        method: 'POST',
                        signal: controller.signal,
                        headers: {
                            Accept: 'application/pdf',
                            'Content-Type': 'application/json',
                            'X-CSRF-TOKEN':
                                document.querySelector<HTMLMetaElement>('meta[name="csrf-token"]')?.content ?? '',
                        },
                        body: JSON.stringify({ html }),
                    },
                );
                if (!response.ok || !response.headers.get('content-type')?.includes('application/pdf'))
                    throw new Error('Das PDF konnte nicht erstellt werden.');
                const blob = await response.blob();
                if (!active) return;
                const url = URL.createObjectURL(blob);
                const link = document.createElement('a');
                link.href = url;
                link.download =
                    /filename="([^"]+)"/.exec(response.headers.get('content-disposition') ?? '')?.[1] ?? 'dokument.pdf';
                document.body.append(link);
                link.click();
                link.remove();
                window.setTimeout(() => URL.revokeObjectURL(url), 1000);
                finished = true;
                toast.success('PDF wurde erstellt.', { id: notice });
            } catch (error) {
                if (active) {
                    finished = true;
                    toast.error(error instanceof Error ? error.message : 'Das PDF konnte nicht erstellt werden.', {
                        id: notice,
                    });
                }
            } finally {
                window.clearTimeout(timeout);
                if (active) done();
            }
        })();
        return () => {
            active = false;
            controller.abort();
            window.clearTimeout(timeout);
            if (!finished) toast.dismiss(notice);
        };
    }, []);
    return (
        <div aria-hidden="true" className="pointer-events-none fixed top-0 -left-[10000px] w-[768px] opacity-0">
            <main
                ref={root}
                className={`print-document mx-auto max-w-3xl px-6 py-12 sm:px-10 ${documentFontClasses[fontFamily]}`}
            >
                <h1 className="mb-6 text-3xl font-semibold">{article.title || 'Unbenannt'}</h1>
                <StaticImageContext.Provider value={{ workspace, article, original: true }}>
                    <PdfExportContext.Provider value>
                        <StaticContent value={value} />
                    </PdfExportContext.Provider>
                </StaticImageContext.Provider>
            </main>
        </div>
    );
}

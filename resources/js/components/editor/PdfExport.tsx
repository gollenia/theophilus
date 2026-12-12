import type { Value } from 'platejs';
import { useEffect, useRef } from 'react';
import { toast } from 'sonner';
import type { DocumentFont } from '@/components/article/documentFont';
import type { WorkspaceSummary } from '@/components/workspace/types';
import { pdf } from '@/routes/articles';

type Props = {
    value: Value;
    fontFamily: DocumentFont;
    article: { id: number; title: string };
    workspace: WorkspaceSummary;
    onFinish: () => void;
};

function wait(signal: AbortSignal): Promise<void> {
    return new Promise((resolve, reject) => {
        const timer = window.setTimeout(() => {
            signal.removeEventListener('abort', abort);
            resolve();
        }, 1000);
        function abort() {
            window.clearTimeout(timer);
            reject(new Error('Die PDF-Erstellung wurde abgebrochen oder hat zu lange gedauert.'));
        }
        if (signal.aborted) abort();
        else signal.addEventListener('abort', abort, { once: true });
    });
}

export function PdfExport({ value, fontFamily, article, workspace, onFinish }: Props) {
    const initial = useRef({ value, fontFamily, article, workspace, onFinish });
    useEffect(() => {
        const {
            value: content,
            fontFamily: font,
            article: currentArticle,
            workspace: currentWorkspace,
            onFinish: done,
        } = initial.current;
        const controller = new AbortController();
        let active = true;
        let finished = false;
        const notice = toast.loading('PDF wird erstellt …');
        const timeout = window.setTimeout(() => controller.abort(), 180000);
        void (async () => {
            try {
                const base = pdf.url({ workspace: currentWorkspace.slug, article: currentArticle.id });
                const start = await fetch(base, {
                    method: 'POST',
                    signal: controller.signal,
                    headers: {
                        Accept: 'application/json',
                        'Content-Type': 'application/json',
                        'X-CSRF-TOKEN':
                            document.querySelector<HTMLMetaElement>('meta[name="csrf-token"]')?.content ?? '',
                    },
                    body: JSON.stringify({ content, font_family: font }),
                });
                if (!start.ok) throw new Error('Der PDF-Auftrag konnte nicht gestartet werden.');
                const { id } = (await start.json()) as { id: string };
                if (!/^[0-9a-f-]{36}$/i.test(id)) throw new Error('Ungültige Antwort vom PDF-Dienst.');
                const statusUrl = `${base}/${id}`;
                while (true) {
                    await wait(controller.signal);
                    const response = await fetch(statusUrl, {
                        signal: controller.signal,
                        headers: { Accept: 'application/json' },
                    });
                    if (!response.ok) throw new Error('Der PDF-Auftrag ist nicht mehr verfügbar.');
                    const status = ((await response.json()) as { status: string }).status;
                    if (status === 'failed') throw new Error('Das PDF konnte nicht erstellt werden.');
                    if (status === 'ready') break;
                }
                const response = await fetch(`${statusUrl}?download=1`, {
                    signal: controller.signal,
                    headers: { Accept: 'application/pdf' },
                });
                if (!response.ok || !response.headers.get('content-type')?.includes('application/pdf'))
                    throw new Error('Das PDF konnte nicht heruntergeladen werden.');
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
    return null;
}

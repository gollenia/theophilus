import { FileText, LoaderCircle } from 'lucide-react';
import { useCallback, useContext, useEffect, useRef, useState } from 'react';
import { DocumentNavigationContext } from '@/components/editor/document-navigation-context';
import { Button } from '@/components/ui/button';
import { csrfHeaders } from '@/components/views/table/propertyValueApi';
import { show, store } from '@/routes/articles/files/transcription';

type Result = {
    status: 'idle' | 'queued' | 'processing' | 'completed' | 'failed';
    transcript: string | null;
    error: string | null;
};
export function AudioTranscriptText({ text }: { text: string }) {
    return (
        <details className="mt-3 rounded-lg border border-neutral-300 bg-background dark:border-neutral-700">
            <summary className="cursor-pointer px-4 py-3 text-sm font-medium">Transkript</summary>
            <div className="max-h-96 overflow-auto border-t border-neutral-300 px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap dark:border-neutral-700">
                {text || 'Keine Sprache erkannt.'}
            </div>
        </details>
    );
}
export function AudioTranscription({
    workspace,
    article,
    fileId,
    blockId,
    transcript,
    readOnly,
    onTranscript,
}: {
    workspace: { slug: string };
    article: { id: number };
    fileId: number;
    blockId: string;
    transcript?: string;
    readOnly: boolean;
    onTranscript: (text: string) => void;
}) {
    const [result, setResult] = useState<Result>({ status: 'idle', transcript: null, error: null });
    const [message, setMessage] = useState('');
    const [starting, setStarting] = useState(false);
    const flush = useContext(DocumentNavigationContext);
    const callback = useRef(onTranscript);
    callback.current = onTranscript;
    const load = useCallback(
        async (signal?: AbortSignal) => {
            const response = await fetch(
                show.url(
                    { workspace: workspace.slug, article: article.id, workspaceFile: fileId },
                    { query: { block_id: blockId } },
                ),
                { headers: { Accept: 'application/json' }, signal },
            );
            if (response.status === 404) return;
            if (!response.ok) throw new Error('Der Transkriptionsstatus konnte nicht geladen werden.');
            const data = (await response.json()) as Result;
            if (signal?.aborted) return;
            setResult(data);
            if (!readOnly && data.status === 'completed' && data.transcript !== null && data.transcript !== transcript)
                callback.current(data.transcript);
        },
        [workspace.slug, article.id, fileId, blockId, readOnly, transcript],
    );
    useEffect(() => {
        const controller = new AbortController();
        void load(controller.signal).catch(() => {
            if (!controller.signal.aborted) setMessage('Der Transkriptionsstatus konnte nicht geladen werden.');
        });
        return () => controller.abort();
    }, [load]);
    useEffect(() => {
        if (result.status !== 'queued' && result.status !== 'processing') return;
        const controller = new AbortController();
        const timer = window.setInterval(() => {
            void load(controller.signal).catch(() => {
                if (!controller.signal.aborted) setMessage('Der Transkriptionsstatus konnte nicht geladen werden.');
            });
        }, 5000);
        return () => {
            controller.abort();
            window.clearInterval(timer);
        };
    }, [result.status, load]);
    async function start() {
        setStarting(true);
        setMessage('');
        try {
            if (flush && !(await flush())) {
                setMessage('Bitte speichere zuerst das Dokument.');
                return;
            }
            const response = await fetch(store.url({ workspace, article, workspaceFile: fileId }), {
                method: 'POST',
                headers: csrfHeaders(),
                body: JSON.stringify({ block_id: blockId }),
            });
            if (!response.ok) {
                const data = await response.json().catch(() => null);
                throw new Error(data?.message ?? 'Die Transkription konnte nicht gestartet werden.');
            }
            const data = (await response.json()) as Result;
            setResult(data);
            if (data.status === 'completed' && data.transcript !== null && data.transcript !== transcript) {
                callback.current(data.transcript);
            }
        } catch (error) {
            setMessage(error instanceof Error ? error.message : 'Die Transkription konnte nicht gestartet werden.');
        } finally {
            setStarting(false);
        }
    }
    const busy = starting || result.status === 'queued' || result.status === 'processing';
    const text = transcript ?? (result.status === 'completed' ? result.transcript : null);
    return (
        <div>
            {text !== null && text !== undefined && <AudioTranscriptText text={text} />}
            {!readOnly && text == null && (
                <div className="mt-2 flex items-center gap-2">
                    <Button size="sm" variant="ghost" disabled={busy} onClick={() => void start()}>
                        {busy ? <LoaderCircle className="animate-spin" /> : <FileText />}
                        {busy
                            ? 'Transkription läuft …'
                            : result.status === 'failed'
                              ? 'Erneut versuchen'
                              : 'Mit OpenAI transkribieren'}
                    </Button>
                </div>
            )}
            {(message || result.error) && (
                <p role="alert" className="mt-1 text-sm text-destructive">
                    {message || result.error}
                </p>
            )}
        </div>
    );
}

import i18n from 'i18next';
import { ChevronDown, FileText, LoaderCircle, Pencil } from 'lucide-react';
import type { PlateEditor } from 'platejs/react';
import { type ReactNode, useCallback, useContext, useEffect, useId, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { BlockEditToolbar } from '@/components/editor/block-edit-toolbar';
import { DocumentNavigationContext } from '@/components/editor/document-navigation-context';
import { TranscriptConvertMenu } from '@/components/editor/transcript-convert-menu';
import { Button } from '@/components/ui/button';
import { csrfHeaders } from '@/components/views/table/propertyValueApi';
import { show, store } from '@/routes/articles/files/transcription';

type Result = {
    status: 'idle' | 'queued' | 'processing' | 'completed' | 'failed';
    transcript: string | null;
    error: string | null;
};
export function AudioTranscriptText({ text }: { text: string }) {
    const { t: tEditor } = useTranslation('editor');

    const [expanded, setExpanded] = useState(false);
    const transcriptId = useId();
    return (
        <section aria-label={tEditor('transcript')} className="border-t border-neutral-300 dark:border-neutral-700">
            <Button
                variant="ghost"
                type="button"
                aria-expanded={expanded}
                aria-controls={transcriptId}
                onClick={() => setExpanded((open) => !open)}
                className="h-auto w-full justify-start gap-2 rounded-b-xl px-4 py-3 text-xs text-muted-foreground print:hidden"
            >
                <ChevronDown aria-hidden className={`size-4 transition-transform ${expanded ? 'rotate-180' : ''}`} />
                {expanded ? tEditor('hideTranscript') : tEditor('showTranscript')}
            </Button>
            <p className="hidden px-4 py-2 text-xs font-medium print:block">{tEditor('transcript')}</p>
            <div
                id={transcriptId}
                className={`max-h-96 overflow-auto px-4 pb-4 text-sm leading-relaxed whitespace-pre-wrap print:block print:max-h-none print:overflow-visible ${expanded ? '' : 'hidden'}`}
            >
                {text || tEditor('noSpeechDetected')}
            </div>
        </section>
    );
}
export function AudioTranscription({
    editor,
    workspace,
    article,
    fileId,
    blockId,
    transcript,
    readOnly,
    onTranscript,
    onEdit,
    children,
}: {
    editor: PlateEditor;
    workspace: { slug: string };
    article: { id: number };
    fileId: number;
    blockId: string;
    transcript?: string;
    readOnly: boolean;
    onTranscript: (text: string) => void;
    onEdit: () => void;
    children: ReactNode;
}) {
    const { t: tEditor } = useTranslation('editor');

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
            if (!response.ok) throw new Error(i18n.t('editor:transcriptionStatusFailed'));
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
            if (!controller.signal.aborted) setMessage(i18n.t('editor:transcriptionStatusFailed'));
        });
        return () => controller.abort();
    }, [load]);
    useEffect(() => {
        if (result.status !== 'queued' && result.status !== 'processing') return;
        const controller = new AbortController();
        const timer = window.setInterval(() => {
            void load(controller.signal).catch(() => {
                if (!controller.signal.aborted) setMessage(i18n.t('editor:transcriptionStatusFailed'));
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
                setMessage(tEditor('saveTheDocumentFirst'));
                return;
            }
            const response = await fetch(store.url({ workspace, article, workspaceFile: fileId }), {
                method: 'POST',
                headers: csrfHeaders(),
                body: JSON.stringify({ block_id: blockId }),
            });
            if (!response.ok) {
                const data = await response.json().catch(() => null);
                throw new Error(data?.message ?? i18n.t('editor:transcriptionStartFailed'));
            }
            const data = (await response.json()) as Result;
            setResult(data);
            if (data.status === 'completed' && data.transcript !== null && data.transcript !== transcript) {
                callback.current(data.transcript);
            }
        } catch (error) {
            setMessage(error instanceof Error ? error.message : i18n.t('editor:transcriptionStartFailed'));
        } finally {
            setStarting(false);
        }
    }
    const busy = starting || result.status === 'queued' || result.status === 'processing';
    const text = transcript ?? (result.status === 'completed' ? result.transcript : null);
    return (
        <div>
            <BlockEditToolbar
                actionLabel="Audioblock-Aktionen"
                active={busy}
                actions={
                    !readOnly && (
                        <>
                            {text == null && (
                                <Button
                                    type="button"
                                    size="icon-sm"
                                    variant="ghost"
                                    className="size-7"
                                    disabled={busy}
                                    aria-label={
                                        result.status === 'failed'
                                            ? tEditor('retryTranscription')
                                            : tEditor('transcribeWithOpenai')
                                    }
                                    title={
                                        result.status === 'failed'
                                            ? tEditor('retryTranscription')
                                            : tEditor('transcribeWithOpenai')
                                    }
                                    onMouseDown={(event) => event.preventDefault()}
                                    onClick={() => void start()}
                                >
                                    {busy ? <LoaderCircle className="animate-spin" /> : <FileText />}
                                </Button>
                            )}
                            {text?.trim() && (
                                <TranscriptConvertMenu
                                    editor={editor}
                                    workspace={workspace}
                                    article={article}
                                    blockId={blockId}
                                    fileId={fileId}
                                    text={text}
                                    onStatus={setMessage}
                                />
                            )}
                            <Button
                                type="button"
                                size="icon-sm"
                                variant="ghost"
                                className="size-7"
                                aria-label={tEditor('changeAudio')}
                                title={tEditor('changeAudio')}
                                onMouseDown={(event) => event.preventDefault()}
                                onClick={onEdit}
                            >
                                <Pencil />
                            </Button>
                        </>
                    )
                }
            >
                <div className="rounded-xl border border-neutral-300 bg-background dark:border-neutral-700">
                    {children}
                    {text !== null && text !== undefined && <AudioTranscriptText text={text} />}
                </div>
            </BlockEditToolbar>
            {busy && (
                <p role="status" className="mt-2 text-xs text-muted-foreground">
                    {tEditor('transcribing')}
                </p>
            )}
            {message && (
                <p role="status" className="mt-1 text-xs text-muted-foreground">
                    {message}
                </p>
            )}
            {result.error && (
                <p role="alert" className="mt-1 text-sm text-destructive">
                    {result.error}
                </p>
            )}
        </div>
    );
}

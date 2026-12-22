import { router } from '@inertiajs/react';
import i18n from 'i18next';
import { Mic, Pause, Play, Square, X } from 'lucide-react';
import { createContext, type ReactNode, useContext, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { registerUpdateGuard } from '@/lib/update-guards';
import { store } from '@/routes/files';
import { page as ideasPage } from '@/routes/ideas';
import { store as uploadIdeaAudio } from '@/routes/ideas/audio';
import { show } from '@/routes/public-articles';

export type RecordingTarget =
    | { ideaId: string; title: string }
    | {
          workspace: { slug: string };
          article: { id: number; public_id: string; title: string };
          blockId?: string;
      };
export function audioUploadUrl(target: RecordingTarget) {
    return 'ideaId' in target ? uploadIdeaAudio.url(target.ideaId) : store.url({ workspace: target.workspace });
}
export type FinishedRecording = { target: RecordingTarget; file: { file_id: number; name: string; size: number } };

type RecorderContextValue = {
    start: (target: RecordingTarget) => void;
    busy: boolean;
    pending: FinishedRecording | null;
    clearPending: () => void;
};
const RecorderContext = createContext<RecorderContextValue | null>(null);
export function useAudioRecorder() {
    const context = useContext(RecorderContext);
    if (!context) throw new Error('Audio recorder provider fehlt.');
    return context;
}

export function AudioRecorderProvider({ children }: { children: ReactNode }) {
    const { t: tEditor } = useTranslation('editor');

    const [target, setTarget] = useState<RecordingTarget | null>(null);
    const [status, setStatus] = useState<
        'idle' | 'starting' | 'recording' | 'paused' | 'uploading' | 'ready' | 'error'
    >('idle');
    const [error, setError] = useState('');
    const [confirmDiscard, setConfirmDiscard] = useState(false);
    const [seconds, setSeconds] = useState(0);
    const [pending, setPending] = useState<FinishedRecording | null>(null);
    const recorder = useRef<MediaRecorder | null>(null);
    const stream = useRef<MediaStream | null>(null);
    const blob = useRef<File | null>(null);
    const starting = useRef(false);
    const cancelled = useRef(false);
    const generation = useRef(0);
    const elapsed = useRef(0);
    const updateBlocked = useRef(false);
    updateBlocked.current = status !== 'idle';
    useEffect(() => registerUpdateGuard(() => !updateBlocked.current), []);
    useEffect(() => {
        if (status !== 'recording') return;
        const startedAt = Date.now();
        const timer = window.setInterval(
            () => setSeconds(Math.floor((elapsed.current + Date.now() - startedAt) / 1000)),
            250,
        );
        return () => {
            window.clearInterval(timer);
            elapsed.current += Date.now() - startedAt;
        };
    }, [status]);
    useEffect(() => {
        if (!['recording', 'paused', 'uploading'].includes(status) && !(status === 'error' && blob.current)) return;
        const warn = (event: BeforeUnloadEvent) => {
            event.preventDefault();
            event.returnValue = '';
        };
        window.addEventListener('beforeunload', warn);
        return () => window.removeEventListener('beforeunload', warn);
    }, [status]);
    async function upload(file: File, destination: RecordingTarget) {
        setStatus('uploading');
        setError('');
        const data = new FormData();
        data.append('file', file);
        try {
            const response = await fetch(audioUploadUrl(destination), {
                method: 'POST',
                headers: {
                    Accept: 'application/json',
                    'X-CSRF-TOKEN': document.querySelector<HTMLMetaElement>('meta[name="csrf-token"]')?.content ?? '',
                },
                body: data,
            });
            if (!response.ok) {
                const result = await response.json().catch(() => null);
                throw new Error(result?.errors?.file?.[0] ?? tEditor('couldNotSaveRecording'));
            }
            const saved = (await response.json()) as { id: number; original_name: string; size: number };
            blob.current = null;
            setPending({
                target: destination,
                file: { file_id: saved.id, name: saved.original_name, size: saved.size },
            });
            setStatus('ready');
        } catch (reason) {
            setError(reason instanceof Error ? reason.message : tEditor('couldNotSaveRecording'));
            setStatus('error');
        }
    }
    async function start(destination: RecordingTarget) {
        if (starting.current || recorder.current || blob.current || pending) return;
        starting.current = true;
        cancelled.current = false;
        const recordingGeneration = ++generation.current;
        setTarget(destination);
        elapsed.current = 0;
        setSeconds(0);
        setStatus('starting');
        setError('');
        try {
            if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined')
                throw new Error(tEditor('microphoneUnavailable'));
            const captured = await navigator.mediaDevices.getUserMedia({ audio: true });
            if (cancelled.current || recordingGeneration !== generation.current) {
                captured.getTracks().forEach((track) => {
                    track.stop();
                });
                return;
            }
            stream.current = captured;
            const mime = ['audio/webm', 'audio/mp4', 'audio/ogg'].find((type) => MediaRecorder.isTypeSupported(type));
            if (!mime) throw new Error(tEditor('recordingFormatUnsupported'));
            const instance = new MediaRecorder(captured, { mimeType: mime });
            recorder.current = instance;
            const chunks: Blob[] = [];
            let failed = false;
            instance.ondataavailable = (event) => {
                if (event.data.size) chunks.push(event.data);
            };
            instance.onerror = () => {
                failed = true;
                if (recordingGeneration !== generation.current) return;
                setError('Die Aufnahme ist fehlgeschlagen.');
                setStatus('error');
            };
            instance.onstop = () => {
                captured.getTracks().forEach((track) => {
                    track.stop();
                });
                if (recordingGeneration !== generation.current) return;
                stream.current = null;
                recorder.current = null;
                if (cancelled.current || failed) return;
                const recorded = new Blob(chunks, { type: mime });
                if (!recorded.size) {
                    setError(i18n.t('editor:recordingEmpty'));
                    setStatus('error');
                    return;
                }
                const extension = mime === 'audio/mp4' ? 'mp4' : mime === 'audio/ogg' ? 'ogg' : 'webm';
                blob.current = new File([recorded], `Aufnahme-${Date.now()}.${extension}`, { type: mime });
                void upload(blob.current, destination);
            };
            instance.start(1000);
            setStatus('recording');
        } catch (reason) {
            if (recordingGeneration !== generation.current) return;
            stream.current?.getTracks().forEach((track) => {
                track.stop();
            });
            stream.current = null;
            setError(reason instanceof Error ? reason.message : tEditor('couldNotOpenTheMicrophone'));
            setStatus('error');
        } finally {
            starting.current = false;
        }
    }
    function close() {
        if (status === 'recording' || status === 'paused' || blob.current) {
            setConfirmDiscard(true);
            return;
        }
        discard();
    }
    function discard() {
        setConfirmDiscard(false);
        cancelled.current = true;
        generation.current += 1;
        if (recorder.current && recorder.current.state !== 'inactive') recorder.current.stop();
        recorder.current = null;
        stream.current?.getTracks().forEach((track) => {
            track.stop();
        });
        stream.current = null;
        blob.current = null;
        setPending(null);
        setStatus('idle');
        setTarget(null);
    }
    return (
        <RecorderContext.Provider
            value={{
                start: (destination) => {
                    void start(destination);
                },
                busy: status !== 'idle',
                pending,
                clearPending: () => {
                    setPending(null);
                    setStatus('idle');
                    setTarget(null);
                },
            }}
        >
            {children}
            {confirmDiscard && (
                <ConfirmDialog
                    title={tEditor('discardRecording')}
                    description={tEditor('theUnsavedRecordingWillBeLost')}
                    confirmLabel={tEditor('discard')}
                    onCancel={() => setConfirmDiscard(false)}
                    onConfirm={discard}
                />
            )}
            {status !== 'idle' && (
                <section
                    aria-label={tEditor('audioRecorder')}
                    inert={confirmDiscard}
                    className="fixed top-3 right-4 z-[80] inert:z-40 flex w-80 max-w-[calc(100vw-2rem)] items-center gap-3 rounded-xl border border-neutral-300 bg-background p-3 shadow-lg dark:border-neutral-700"
                >
                    <span
                        className={`flex size-10 shrink-0 items-center justify-center rounded-full ${status === 'recording' ? 'bg-red-100 text-red-600 dark:bg-red-950 dark:text-red-400' : 'bg-muted text-muted-foreground'}`}
                    >
                        <Mic className="size-5" />
                    </span>
                    <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium">
                            {status === 'recording'
                                ? tEditor('recording')
                                : status === 'paused'
                                  ? tEditor('recordingPaused')
                                  : status === 'starting'
                                    ? tEditor('openingMicrophone')
                                    : status === 'uploading'
                                      ? tEditor('savingRecording')
                                      : status === 'ready'
                                        ? tEditor('recordingSaved')
                                        : tEditor('recordingFailed')}
                        </p>
                        <p
                            className="break-words text-xs text-muted-foreground"
                            role={status === 'error' ? 'alert' : undefined}
                        >
                            {status === 'recording' || status === 'paused'
                                ? `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')} · ${(target && 'ideaId' in target ? target.title : target?.article.title) ?? tEditor('document')}`
                                : error || (target && 'ideaId' in target ? target.title : target?.article.title)}
                        </p>
                    </div>
                    {(status === 'recording' || status === 'paused') && (
                        <Button
                            size="icon-sm"
                            variant="outline"
                            aria-label={status === 'paused' ? tEditor('resumeRecording') : tEditor('pauseRecording')}
                            title={status === 'paused' ? tEditor('resumeRecording') : tEditor('pauseRecording')}
                            onClick={() => {
                                const current = recorder.current;
                                if (!current) return;
                                if (current.state === 'recording') {
                                    current.pause();
                                    setStatus('paused');
                                } else if (current.state === 'paused') {
                                    current.resume();
                                    setStatus('recording');
                                }
                            }}
                        >
                            {status === 'paused' ? <Play /> : <Pause />}
                        </Button>
                    )}
                    {(status === 'recording' || status === 'paused') && (
                        <Button
                            size="icon-sm"
                            variant="outline"
                            aria-label={tEditor('stopRecording')}
                            title={tEditor('stopRecording')}
                            onClick={() => recorder.current?.stop()}
                        >
                            <Square />
                        </Button>
                    )}
                    {status === 'ready' && pending && (
                        <Button
                            size="sm"
                            variant="outline"
                            onClick={() =>
                                router.visit(
                                    'ideaId' in pending.target
                                        ? ideasPage.url({ query: { idea: pending.target.ideaId } })
                                        : show(pending.target.article.public_id),
                                )
                            }
                        >
                            {tEditor('goToDocument')}
                        </Button>
                    )}
                    {status === 'error' && blob.current && target && (
                        <Button
                            size="sm"
                            variant="outline"
                            onClick={() => {
                                if (blob.current) void upload(blob.current, target);
                            }}
                        >
                            {tEditor('retry')}
                        </Button>
                    )}
                    {status === 'error' && blob.current && (
                        <Button
                            size="sm"
                            variant="outline"
                            onClick={() => {
                                if (!blob.current) return;
                                const url = URL.createObjectURL(blob.current);
                                const link = document.createElement('a');
                                link.href = url;
                                link.download = blob.current.name;
                                link.click();
                                window.setTimeout(() => URL.revokeObjectURL(url), 1000);
                            }}
                        >
                            {tEditor('download')}
                        </Button>
                    )}
                    {status !== 'uploading' && (
                        <Button size="icon-sm" variant="ghost" aria-label={tEditor('closeRecorder')} onClick={close}>
                            <X />
                        </Button>
                    )}
                </section>
            )}
        </RecorderContext.Provider>
    );
}

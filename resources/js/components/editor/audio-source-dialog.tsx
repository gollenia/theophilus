import { Mic, Upload } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { type RecordingTarget, useAudioRecorder } from '@/components/editor/audio-recorder-provider';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { store } from '@/routes/files';

export type AudioSource = { file_id: number; name: string; size: number };
export function AudioSourceDialog({
    workspace,
    target,
    open,
    onOpenChange,
    onSelect,
}: {
    workspace: { slug: string };
    target: RecordingTarget;
    open: boolean;
    onOpenChange: (open: boolean) => void;
    onSelect: (source: AudioSource) => void;
}) {
    const { start, busy } = useAudioRecorder();
    const [error, setError] = useState('');
    const [uploading, setUploading] = useState(false);
    const input = useRef<HTMLInputElement>(null);
    const controller = useRef<AbortController | null>(null);
    useEffect(() => {
        if (open) {
            setError('');
            setUploading(false);
        }
        return () => {
            controller.current?.abort();
        };
    }, [open]);
    async function upload(file: File) {
        setError('');
        setUploading(true);
        const request = new AbortController();
        controller.current = request;
        const data = new FormData();
        data.append('file', file);
        try {
            const response = await fetch(store.url({ workspace }), {
                method: 'POST',
                headers: {
                    Accept: 'application/json',
                    'X-CSRF-TOKEN': document.querySelector<HTMLMetaElement>('meta[name="csrf-token"]')?.content ?? '',
                },
                body: data,
                signal: request.signal,
            });
            if (!response.ok) {
                const result = await response.json().catch(() => null);
                throw new Error(result?.errors?.file?.[0] ?? 'Die Audiodatei konnte nicht hochgeladen werden.');
            }
            const result = (await response.json()) as { id: number; original_name: string; size: number };
            if (!request.signal.aborted)
                onSelect({ file_id: result.id, name: result.original_name, size: result.size });
        } catch (reason) {
            if (!request.signal.aborted) setError(reason instanceof Error ? reason.message : 'Upload fehlgeschlagen.');
        } finally {
            if (!request.signal.aborted) setUploading(false);
            if (controller.current === request) controller.current = null;
        }
    }
    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>Audio einfügen</DialogTitle>
                    <DialogDescription>Lade eine Audiodatei hoch oder nimm direkt etwas auf.</DialogDescription>
                </DialogHeader>
                <div className="grid gap-3 sm:grid-cols-2">
                    <input
                        ref={input}
                        type="file"
                        accept="audio/*,.mp3,.wav,.ogg,.webm,.m4a,.mp4"
                        className="sr-only"
                        aria-label="Audiodatei auswählen"
                        onChange={(event) => {
                            const file = event.target.files?.[0];
                            event.target.value = '';
                            if (file) void upload(file);
                        }}
                    />
                    <button
                        type="button"
                        disabled={uploading}
                        className="flex min-h-32 flex-col items-center justify-center gap-2 rounded-lg border border-neutral-300 p-4 text-sm font-medium hover:bg-accent disabled:opacity-50 dark:border-neutral-700"
                        onClick={() => input.current?.click()}
                    >
                        <Upload className="size-5 text-muted-foreground" />
                        {uploading ? 'Wird hochgeladen …' : 'Datei hochladen'}
                    </button>
                    <button
                        type="button"
                        disabled={uploading || busy}
                        className="flex min-h-32 flex-col items-center justify-center gap-2 rounded-lg border border-neutral-300 p-4 text-sm font-medium hover:bg-accent disabled:opacity-50 dark:border-neutral-700"
                        onClick={() => {
                            start(target);
                            onOpenChange(false);
                        }}
                    >
                        <Mic className="size-5 text-muted-foreground" />
                        {busy ? 'Recorder bereits aktiv' : 'Aufnahme starten'}
                    </button>
                </div>
                {error && (
                    <p role="alert" className="text-sm text-destructive">
                        {error}
                    </p>
                )}
            </DialogContent>
        </Dialog>
    );
}

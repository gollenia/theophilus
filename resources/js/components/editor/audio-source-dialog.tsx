import i18n from 'i18next';
import { Mic, Upload } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { audioUploadUrl, type RecordingTarget, useAudioRecorder } from '@/components/editor/audio-recorder-provider';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';

export type AudioSource = { file_id: number; name: string; size: number };
export function AudioSourceDialog({
    target,
    open,
    onOpenChange,
    onSelect,
}: {
    target: RecordingTarget;
    open: boolean;
    onOpenChange: (open: boolean) => void;
    onSelect: (source: AudioSource) => void;
}) {
    const { t: tEditor } = useTranslation('editor');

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
            const response = await fetch(audioUploadUrl(target), {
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
                throw new Error(result?.errors?.file?.[0] ?? i18n.t('editor:audioUploadFailed'));
            }
            const result = (await response.json()) as { id: number; original_name: string; size: number };
            if (!request.signal.aborted)
                onSelect({ file_id: result.id, name: result.original_name, size: result.size });
        } catch (reason) {
            if (!request.signal.aborted) setError(reason instanceof Error ? reason.message : tEditor('uploadFailed'));
        } finally {
            if (!request.signal.aborted) setUploading(false);
            if (controller.current === request) controller.current = null;
        }
    }
    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>{tEditor('insertAudio')}</DialogTitle>
                    <DialogDescription>{tEditor('uploadAnAudioFileOrRecord')}</DialogDescription>
                </DialogHeader>
                <div className="grid gap-3 sm:grid-cols-2">
                    <input
                        ref={input}
                        type="file"
                        accept="audio/*,.mp3,.wav,.ogg,.webm,.m4a,.mp4"
                        className="sr-only"
                        aria-label={tEditor('chooseAudioFile')}
                        onChange={(event) => {
                            const file = event.target.files?.[0];
                            event.target.value = '';
                            if (file) void upload(file);
                        }}
                    />
                    <Button
                        variant="outline"
                        type="button"
                        disabled={uploading}
                        className="h-auto min-h-32 flex-col gap-2 rounded-lg whitespace-normal p-4"
                        onClick={() => input.current?.click()}
                    >
                        <Upload className="size-5 text-muted-foreground" />
                        {uploading ? tEditor('uploading') : tEditor('uploadFile')}
                    </Button>
                    <Button
                        variant="outline"
                        type="button"
                        disabled={uploading || busy}
                        className="h-auto min-h-32 flex-col gap-2 rounded-lg whitespace-normal p-4"
                        onClick={() => {
                            start(target);
                            onOpenChange(false);
                        }}
                    >
                        <Mic className="size-5 text-muted-foreground" />
                        {busy ? tEditor('recorderAlreadyActive') : tEditor('startRecording')}
                    </Button>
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

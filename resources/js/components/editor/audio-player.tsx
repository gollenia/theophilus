import { AudioLines, Pause, Play, Volume2, VolumeX } from 'lucide-react';
import { useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { audio as audioFile } from '@/routes/articles/files';

function formatTime(seconds: number): string {
    if (!Number.isFinite(seconds)) return '0:00';
    const value = Math.floor(seconds);
    return `${Math.floor(value / 60)}:${String(value % 60).padStart(2, '0')}`;
}
export function AudioPlayer({
    workspace,
    article,
    fileId,
    name,
    framed = true,
    url,
}: {
    workspace?: { slug: string };
    article?: { id: number };
    fileId?: number;
    name?: string;
    framed?: boolean;
    url?: string;
}) {
    const player = useRef<HTMLAudioElement>(null);
    const [playing, setPlaying] = useState(false);
    const [muted, setMuted] = useState(false);
    const [duration, setDuration] = useState(0);
    const [time, setTime] = useState(0);
    const [failed, setFailed] = useState(false);
    if (!fileId || (!url && (!workspace || !article)))
        return <p className="text-sm text-muted-foreground">Audio nicht verfügbar.</p>;
    const source =
        url ?? (workspace && article ? audioFile.url({ workspace, article, workspaceFile: fileId }) : undefined);
    const validDuration = Number.isFinite(duration) && duration > 0 ? duration : 0;
    return (
        <div
            className={
                framed ? 'rounded-xl border border-neutral-300 bg-background p-4 dark:border-neutral-700' : 'p-4'
            }
        >
            {/* biome-ignore lint/a11y/useMediaCaption: User-provided audio has no available caption track. */}
            <audio
                ref={player}
                src={source}
                preload="metadata"
                onTimeUpdate={(event) => setTime(event.currentTarget.currentTime)}
                onDurationChange={(event) => setDuration(event.currentTarget.duration)}
                onPlay={() => setPlaying(true)}
                onPause={() => setPlaying(false)}
                onError={() => setFailed(true)}
            />
            <div className="flex items-center gap-3 pr-16">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
                    <AudioLines className="size-5" />
                </span>
                <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{name || 'Audio'}</p>
                    <p className="text-xs text-muted-foreground">Audiodatei</p>
                </div>
            </div>
            {failed ? (
                <p role="alert" className="mt-3 text-xs text-destructive">
                    Audio konnte nicht geladen werden.
                </p>
            ) : (
                <div className="mt-4 flex items-center gap-3">
                    <Button
                        type="button"
                        size="icon"
                        className="size-9 shrink-0 rounded-full"
                        aria-label={playing ? 'Pause' : 'Abspielen'}
                        onClick={() => {
                            if (playing) player.current?.pause();
                            else void player.current?.play().catch(() => setFailed(true));
                        }}
                    >
                        {playing ? <Pause /> : <Play />}
                    </Button>
                    <span className="min-w-9 text-right text-xs tabular-nums text-muted-foreground">
                        {formatTime(time)}
                    </span>
                    <input
                        aria-label="Wiedergabeposition"
                        type="range"
                        min={0}
                        max={validDuration}
                        step="0.1"
                        value={Math.min(time, validDuration)}
                        disabled={!validDuration}
                        onChange={(event) => {
                            if (player.current) player.current.currentTime = Number(event.target.value);
                        }}
                        className="h-1 w-full min-w-0 accent-foreground"
                    />
                    <span className="min-w-9 text-xs tabular-nums text-muted-foreground">{formatTime(duration)}</span>
                    <Button
                        type="button"
                        size="icon-sm"
                        variant="ghost"
                        className="shrink-0"
                        aria-label={muted ? 'Ton einschalten' : 'Stummschalten'}
                        onClick={() => {
                            if (player.current) {
                                player.current.muted = !player.current.muted;
                                setMuted(player.current.muted);
                            }
                        }}
                    >
                        {muted ? <VolumeX /> : <Volume2 />}
                    </Button>
                </div>
            )}
        </div>
    );
}

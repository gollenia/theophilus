import { AudioLines, Pause, Play, Volume2, VolumeX } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Slider } from '@/components/ui/slider';
import { audio as audioFile } from '@/routes/articles/files';

function formatTime(seconds: number): string {
    if (!Number.isFinite(seconds)) return '0:00';
    const value = Math.floor(seconds);
    return `${Math.floor(value / 60)}:${String(value % 60).padStart(2, '0')}`;
}
function playbackDuration(audio: HTMLAudioElement) {
    if (Number.isFinite(audio.duration) && audio.duration > 0) return audio.duration;
    // Some browser recordings have no duration in their WebM header.
    if (audio.ended) return audio.currentTime;
    const ranges = audio.seekable;
    const end = ranges.length ? ranges.end(ranges.length - 1) : 0;
    return Number.isFinite(end) && end > 0 ? end : 0;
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
    const { t: tEditor } = useTranslation('editor');

    const player = useRef<HTMLAudioElement>(null);
    const [playing, setPlaying] = useState(false);
    const [muted, setMuted] = useState(false);
    const [duration, setDuration] = useState(0);
    const [time, setTime] = useState(0);
    const [failed, setFailed] = useState(false);
    const source = fileId
        ? (url ?? (workspace && article ? audioFile.url({ workspace, article, workspaceFile: fileId }) : undefined))
        : undefined;

    useEffect(() => {
        const audio = player.current;
        if (!audio || !source) return;
        let timer: number | undefined;
        const updateTime = () => setTime(audio.currentTime);
        const sync = () => {
            const active = !audio.paused && !audio.ended && !audio.error;
            setPlaying(active);
            setFailed(!!audio.error);
            setDuration(playbackDuration(audio));
            updateTime();
            // Always sample the media clock so stalls and background playback cannot cause drift.
            if (active && timer === undefined) timer = window.setInterval(updateTime, 50);
            if (!active && timer !== undefined) {
                window.clearInterval(timer);
                timer = undefined;
            }
        };
        const events = ['loadedmetadata', 'durationchange', 'progress', 'play', 'pause', 'seeked', 'ended', 'error'];
        for (const event of events) audio.addEventListener(event, sync);
        sync();
        return () => {
            window.clearInterval(timer);
            for (const event of events) audio.removeEventListener(event, sync);
        };
    }, [source]);

    if (!source) return <p className="text-sm text-muted-foreground">{tEditor('audioUnavailable')}</p>;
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
            />
            <div className="flex items-center gap-3 pr-16">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
                    <AudioLines className="size-5" />
                </span>
                <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{name || tEditor('audio')}</p>
                    <p className="text-xs text-muted-foreground">{tEditor('audioFile')}</p>
                </div>
            </div>
            {failed ? (
                <p role="alert" className="mt-3 text-xs text-destructive">
                    {tEditor('couldNotLoadAudio')}
                </p>
            ) : (
                <div className="mt-4 flex items-center gap-3">
                    <Button
                        type="button"
                        size="icon"
                        className="size-9 shrink-0 rounded-full"
                        aria-label={playing ? tEditor('pause') : tEditor('play')}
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
                    <Slider
                        aria-label={tEditor('playbackPosition')}
                        min={0}
                        max={duration || 1}
                        step={0.01}
                        value={Math.min(time, duration)}
                        aria-valuetext={formatTime(time)}
                        disabled={!duration}
                        onValueChange={(value) => {
                            const audio = player.current;
                            if (!audio) return;
                            audio.currentTime = typeof value === 'number' ? value : value[0];
                            setTime(audio.currentTime);
                        }}
                        className="min-w-0 flex-1"
                    />
                    <span className="min-w-9 text-xs tabular-nums text-muted-foreground">
                        {duration ? formatTime(duration) : '–:––'}
                    </span>
                    <Button
                        type="button"
                        size="icon-sm"
                        variant="ghost"
                        className="shrink-0"
                        aria-label={muted ? tEditor('unmute') : tEditor('mute')}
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

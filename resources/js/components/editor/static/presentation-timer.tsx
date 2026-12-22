import { Clock3, Pause, Play, RotateCcw, Timer } from 'lucide-react';
import { useEffect, useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
    formatTimer,
    type TimerState,
    timerDisplaySeconds,
    timerElapsed,
} from '@/components/editor/static/presentation-time';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Popover, PopoverContent, PopoverTitle, PopoverTrigger } from '@/components/ui/popover';
import { useFormatters } from '@/i18n';

const initialTimer: TimerState = { mode: 'stopwatch', duration: 25 * 60_000, elapsed: 0, startedAt: null };

export function PresentationTimer() {
    const { t: tEditor } = useTranslation('editor');
    const { time } = useFormatters();

    const id = useId();
    const [now, setNow] = useState(() => Date.now());
    const [timer, setTimer] = useState<TimerState>(initialTimer);
    const [minutes, setMinutes] = useState('25');
    useEffect(() => {
        const tick = () => setNow(Date.now());
        const interval = window.setInterval(tick, 1000);
        document.addEventListener('visibilitychange', tick);
        return () => {
            window.clearInterval(interval);
            document.removeEventListener('visibilitychange', tick);
        };
    }, []);
    const elapsed = timerElapsed(timer, now);
    const finished = timer.mode === 'countdown' && elapsed >= timer.duration;
    const running = timer.startedAt !== null && !finished;
    const display = formatTimer(timerDisplaySeconds(timer, now));
    const clock = time(now);
    function toggleTimer() {
        const timestamp = Date.now();
        setNow(timestamp);
        setTimer((current) => {
            const currentElapsed = timerElapsed(current, timestamp);
            if (current.startedAt !== null && !(current.mode === 'countdown' && currentElapsed >= current.duration)) {
                return { ...current, elapsed: currentElapsed, startedAt: null };
            }
            return {
                ...current,
                elapsed: current.mode === 'countdown' && currentElapsed >= current.duration ? 0 : currentElapsed,
                startedAt: timestamp,
            };
        });
    }
    function reset() {
        setTimer((current) => ({ ...current, elapsed: 0, startedAt: null }));
    }
    function setDuration(value: string) {
        const parsed = Number(value);
        if (!Number.isInteger(parsed) || parsed < 1 || parsed > 1440) {
            setMinutes(String(timer.duration / 60_000));
            return;
        }
        setMinutes(String(parsed));
        if (parsed * 60_000 === timer.duration) return;
        setTimer((current) => ({ ...current, duration: parsed * 60_000, elapsed: 0, startedAt: null }));
    }
    return (
        <div className="flex min-w-0 items-center gap-2 sm:gap-4">
            <div className="flex items-center gap-1.5 text-sm text-muted-foreground">
                <span className="sr-only">{tEditor('time')} </span>
                <Clock3 aria-hidden="true" className="size-4" />
                <span className="tabular-nums">{clock}</span>
            </div>
            <div className="flex items-center gap-0.5">
                <Popover>
                    <PopoverTrigger
                        render={
                            <button
                                type="button"
                                aria-label={tEditor('timerSettings', {
                                    mode: tEditor(timer.mode === 'countdown' ? 'countdown' : 'stopwatch'),
                                    display,
                                })}
                                className={`flex h-8 items-center gap-1.5 rounded-md px-1.5 text-sm tabular-nums hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring ${finished ? 'text-destructive' : 'text-muted-foreground'}`}
                            />
                        }
                    >
                        <Timer aria-hidden="true" className="size-4" />
                        <span>{display}</span>
                    </PopoverTrigger>
                    <PopoverContent align="start" className="w-64 gap-3">
                        <PopoverTitle>{tEditor('timer')}</PopoverTitle>
                        <div className="grid grid-cols-2 gap-2">
                            <Button
                                type="button"
                                size="sm"
                                variant={timer.mode === 'stopwatch' ? 'secondary' : 'outline'}
                                aria-pressed={timer.mode === 'stopwatch'}
                                onClick={() =>
                                    setTimer((current) =>
                                        current.mode === 'stopwatch'
                                            ? current
                                            : {
                                                  ...current,
                                                  mode: 'stopwatch',
                                                  elapsed: 0,
                                                  startedAt: null,
                                              },
                                    )
                                }
                            >
                                {tEditor('stopwatch')}
                            </Button>
                            <Button
                                type="button"
                                size="sm"
                                variant={timer.mode === 'countdown' ? 'secondary' : 'outline'}
                                aria-pressed={timer.mode === 'countdown'}
                                onClick={() =>
                                    setTimer((current) =>
                                        current.mode === 'countdown'
                                            ? current
                                            : {
                                                  ...current,
                                                  mode: 'countdown',
                                                  elapsed: 0,
                                                  startedAt: null,
                                              },
                                    )
                                }
                            >
                                {tEditor('countdown')}
                            </Button>
                        </div>
                        {timer.mode === 'countdown' && (
                            <div className="flex items-center gap-2">
                                <label htmlFor={id} className="text-sm">
                                    {tEditor('duration')}
                                </label>
                                <Input
                                    id={id}
                                    type="number"
                                    min={1}
                                    max={1440}
                                    inputMode="numeric"
                                    value={minutes}
                                    onChange={(event) => setMinutes(event.target.value)}
                                    onBlur={() => setDuration(minutes)}
                                    onKeyDown={(event) => {
                                        if (event.key === 'Enter') {
                                            event.preventDefault();
                                            event.currentTarget.blur();
                                        }
                                    }}
                                    className="ml-auto h-8 w-20"
                                />
                                <span className="text-sm text-muted-foreground">{tEditor('min')}</span>
                            </div>
                        )}
                        {finished && (
                            <p role="status" className="text-xs text-destructive">
                                {tEditor('timeIsUp')}
                            </p>
                        )}
                        <Button type="button" size="sm" variant="ghost" onClick={reset}>
                            <RotateCcw /> {tEditor('reset')}
                        </Button>
                    </PopoverContent>
                </Popover>
                <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    aria-label={running ? tEditor('pauseTimer') : tEditor('startTimer')}
                    title={running ? tEditor('pauseAction') : tEditor('start')}
                    onClick={toggleTimer}
                >
                    {running ? <Pause /> : <Play />}
                </Button>
            </div>
        </div>
    );
}

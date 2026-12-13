export type TimerState = {
    mode: 'stopwatch' | 'countdown';
    duration: number;
    elapsed: number;
    startedAt: number | null;
};

export function timerElapsed(timer: TimerState, now: number): number {
    const elapsed = Math.max(0, timer.elapsed + (timer.startedAt === null ? 0 : Math.max(0, now - timer.startedAt)));
    return timer.mode === 'countdown' ? Math.min(timer.duration, elapsed) : elapsed;
}

export function timerDisplaySeconds(timer: TimerState, now: number): number {
    const elapsed = timerElapsed(timer, now);
    return timer.mode === 'countdown'
        ? Math.ceil(Math.max(0, timer.duration - elapsed) / 1000)
        : Math.floor(elapsed / 1000);
}

export function formatTimer(seconds: number): string {
    const total = Math.max(0, Math.floor(seconds));
    const hours = Math.floor(total / 3600);
    const minutes = Math.floor((total % 3600) / 60);
    const remaining = total % 60;
    return hours > 0
        ? `${hours}:${String(minutes).padStart(2, '0')}:${String(remaining).padStart(2, '0')}`
        : `${String(minutes).padStart(2, '0')}:${String(remaining).padStart(2, '0')}`;
}

export function readingProgress(scrollTop: number, scrollHeight: number, clientHeight: number): number {
    const scrollable = scrollHeight - clientHeight;
    return scrollable <= 0 ? 100 : Math.round(Math.max(0, Math.min(1, scrollTop / scrollable)) * 100);
}

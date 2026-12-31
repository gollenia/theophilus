import { backgroundSignal } from '../../lib/backgroundSignal.ts';

const waiting: (() => void)[] = [];
let running = 0;

export async function calendarRequest<T>(signal: AbortSignal, read: (signal: AbortSignal) => Promise<T>): Promise<T> {
    signal.throwIfAborted();
    if (running < 3) running++;
    else
        await new Promise<void>((resolve, reject) => {
            const start = () => {
                signal.removeEventListener('abort', cancel);
                resolve();
            };
            const cancel = () => {
                waiting.splice(waiting.indexOf(start), 1);
                reject(signal.reason);
            };
            waiting.push(start);
            signal.addEventListener('abort', cancel, { once: true });
        });
    try {
        signal.throwIfAborted();
        return await read(backgroundSignal(signal));
    } finally {
        const next = waiting.shift();
        if (next) next();
        else running--;
    }
}

export function calendarRefresh(update: () => void, delay: number) {
    let scheduled: number | undefined;
    function schedule() {
        window.clearTimeout(scheduled);
        if (!document.hidden)
            scheduled = window.setTimeout(() => {
                if (!document.hidden) update();
            }, delay);
    }
    const timer = window.setInterval(schedule, 300000);
    window.addEventListener('focus', schedule);
    document.addEventListener('visibilitychange', schedule);
    return () => {
        window.clearTimeout(scheduled);
        window.clearInterval(timer);
        window.removeEventListener('focus', schedule);
        document.removeEventListener('visibilitychange', schedule);
    };
}

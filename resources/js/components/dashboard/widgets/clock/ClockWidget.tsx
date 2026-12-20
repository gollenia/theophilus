import { useEffect, useState } from 'react';
import { formatClockTime } from './clock';

export function ClockWidget() {
    const [now, setNow] = useState(() => new Date());

    useEffect(() => {
        const update = () => setNow(new Date());
        const timer = setInterval(update, 1000);
        document.addEventListener('visibilitychange', update);
        return () => {
            clearInterval(timer);
            document.removeEventListener('visibilitychange', update);
        };
    }, []);

    return (
        <div className="flex min-h-full items-center justify-center">
            <time
                dateTime={now.toISOString()}
                className="text-center text-4xl font-semibold tracking-tight tabular-nums"
            >
                {formatClockTime(now)}
            </time>
        </div>
    );
}

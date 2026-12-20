import { de } from 'date-fns/locale';
import { useEffect, useState } from 'react';
import { Calendar } from '@/components/ui/calendar';

export function MiniCalendarWidget() {
    const [today, setToday] = useState(() => new Date());

    useEffect(() => {
        let timer: ReturnType<typeof setTimeout>;
        function updateToday() {
            const now = new Date();
            setToday(now);
            const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
            clearTimeout(timer);
            timer = setTimeout(updateToday, tomorrow.getTime() - now.getTime());
        }
        updateToday();
        document.addEventListener('visibilitychange', updateToday);
        return () => {
            clearTimeout(timer);
            document.removeEventListener('visibilitychange', updateToday);
        };
    }, []);

    return <Calendar locale={de} today={today} fixedWeeks className="mx-auto bg-transparent p-0" />;
}

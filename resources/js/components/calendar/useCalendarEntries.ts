import { format } from 'date-fns';
import { useEffect, useState } from 'react';
import type { CalendarEvent } from '@/components/reui/event-calendar/event-calendar-types';
import { entries } from '@/routes/calendar';
import { localCalendarDate } from './calendarDate';

type Entry = {
    id: string;
    type: string;
    title: string;
    start: string;
    end: string;
    allDay: boolean;
    url: string;
    color: string;
};

function toEvent(entry: Entry): CalendarEvent {
    const date = entry.allDay ? localCalendarDate : (value: string) => new Date(value);
    const start = date(entry.start);
    const end = date(entry.end);
    if (!start || !end || !(end > start)) throw new RangeError('Invalid calendar entry');
    return { ...entry, start, end, readOnly: true, data: { url: entry.url } };
}

export function useCalendarEntries(enabled: boolean, range: { start: string; end: string }) {
    const [events, setEvents] = useState<CalendarEvent[]>([]);
    const [failed, setFailed] = useState(false);
    const start = format(new Date(range.start), 'yyyy-MM-dd');
    const end = format(new Date(range.end), 'yyyy-MM-dd');
    useEffect(() => {
        if (!enabled) return;
        const controller = new AbortController();
        const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
        fetch(entries.url({ query: { start, end, timezone } }), {
            signal: controller.signal,
            headers: { Accept: 'application/json' },
        })
            .then(async (response) => {
                if (!response.ok) throw new Error();
                const data: { entries: Entry[] } = await response.json();
                if (controller.signal.aborted) return;
                setEvents(data.entries.map(toEvent));
                setFailed(false);
            })
            .catch(() => {
                if (controller.signal.aborted) return;
                setEvents([]);
                setFailed(true);
            });
        return () => controller.abort();
    }, [enabled, start, end]);
    return { events, failed };
}

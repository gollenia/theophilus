import { format } from 'date-fns';
import { useEffect, useMemo, useState } from 'react';
import type { CalendarEvent } from '@/components/reui/event-calendar/event-calendar-types';
import { entries } from '@/routes/calendar';
import { localCalendarDate } from './calendarDate';
import { type LocalSource, localSources } from './useCalendarSelection';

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

function toEvent(entry: Entry) {
    const date = entry.allDay ? localCalendarDate : (value: string) => new Date(value);
    const start = date(entry.start);
    const end = date(entry.end);
    if (!start || !end || !(end > start)) throw new RangeError('Invalid calendar entry');
    return { ...entry, start, end, readOnly: true, data: { url: entry.url } };
}

export function useCalendarEntries(sources: LocalSource[], range: { start: string; end: string }) {
    const enabled = sources.length > 0;
    const [loaded, setLoaded] = useState<(CalendarEvent & { type: string })[]>([]);
    const events = useMemo<CalendarEvent[]>(
        () =>
            sources.length === localSources.length
                ? loaded
                : loaded.filter((item) => sources.some((type) => type === item.type)),
        [loaded, sources],
    );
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
                setLoaded(data.entries.map(toEvent));
                setFailed(false);
            })
            .catch(() => {
                if (controller.signal.aborted) return;
                setLoaded([]);
                setFailed(true);
            });
        return () => controller.abort();
    }, [enabled, start, end]);
    return { events, failed: enabled && failed };
}

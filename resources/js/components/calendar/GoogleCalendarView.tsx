import {
    type CalendarEvent,
    createViewDay,
    createViewMonthAgenda,
    createViewMonthGrid,
    createViewWeek,
} from '@schedule-x/calendar';
import { ScheduleXCalendar, useCalendarApp } from '@schedule-x/react';
import { useEffect, useMemo, useState } from 'react';
import 'temporal-polyfill/global';
import '@schedule-x/theme-default/dist/index.css';
import '@/components/views/calendar/calendar.css';
import { useGoogleCalendar } from '@/components/calendar/GoogleCalendarContext';
import { type GoogleEvent, toCalendarEvent } from '@/components/calendar/googleCalendarEvents';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { events as eventsRoute } from '@/routes/google-calendar';

export function GoogleCalendarView({ calendarId }: { calendarId: string }) {
    const { revision } = useGoogleCalendar();
    const [range, setRange] = useState(() => {
        const now = Date.now();
        return { start: new Date(now - 45 * 86400000).toISOString(), end: new Date(now + 45 * 86400000).toISOString() };
    });
    const [events, setEvents] = useState<GoogleEvent[]>([]);
    const [error, setError] = useState('');
    const [selectedId, setSelectedId] = useState<string | null>(null);
    const selected = events.find((event) => event.id === selectedId);
    const calendarEvents = useMemo(
        () => events.map((event) => toCalendarEvent(event)).filter((event): event is CalendarEvent => event !== null),
        [events],
    );
    const calendar = useCalendarApp({
        views: [createViewMonthGrid(), createViewMonthAgenda(), createViewWeek(), createViewDay()],
        defaultView: 'month-grid',
        locale: 'de-DE',
        firstDayOfWeek: 1,
        events: [],
        callbacks: {
            onRangeUpdate(next) {
                setRange({
                    start: next.start.toInstant().toString(),
                    end: next.end.add({ days: 1 }).toInstant().toString(),
                });
            },
            onEventClick(event) {
                setSelectedId(String(event.id));
            },
        },
    });
    useEffect(() => {
        calendar?.events.set(calendarEvents);
    }, [calendar, calendarEvents]);
    // biome-ignore lint/correctness/useExhaustiveDependencies: Refresh the visible events after creating one.
    useEffect(() => {
        const controller = new AbortController();
        setError('');
        fetch(eventsRoute.url({ query: { calendar_id: calendarId, start: range.start, end: range.end } }), {
            headers: { Accept: 'application/json' },
            signal: controller.signal,
        })
            .then((response) => {
                if (!response.ok) throw new Error();
                return response.json();
            })
            .then((data: { events: GoogleEvent[] }) => setEvents(data.events))
            .catch(() => {
                if (!controller.signal.aborted) {
                    setEvents([]);
                    setError('Termine konnten nicht geladen werden.');
                }
            });
        return () => controller.abort();
    }, [calendarId, range, revision]);
    return (
        <>
            <div className="collection-calendar">
                <ScheduleXCalendar calendarApp={calendar} />
            </div>
            {error && (
                <p role="alert" className="mt-3 text-sm text-destructive">
                    {error}
                </p>
            )}
            <Dialog
                open={!!selected}
                onOpenChange={(open) => {
                    if (!open) setSelectedId(null);
                }}
            >
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>{selected?.summary || 'Termin'}</DialogTitle>
                        <DialogDescription>{selected?.location || 'Google Kalender'}</DialogDescription>
                    </DialogHeader>
                    {selected?.description && <p className="whitespace-pre-wrap text-sm">{selected.description}</p>}
                </DialogContent>
            </Dialog>
        </>
    );
}

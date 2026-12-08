import { createViewDay, createViewMonthAgenda, createViewMonthGrid, createViewWeek } from '@schedule-x/calendar';
import { ScheduleXCalendar, useCalendarApp } from '@schedule-x/react';
import { useEffect, useMemo, useState } from 'react';
import 'temporal-polyfill/global';
import '@schedule-x/theme-default/dist/index.css';
import '@/components/views/calendar/calendar.css';
import { CalendarEventArticles } from '@/components/calendar/CalendarEventArticles';
import { type GoogleCalendarInfo, useGoogleCalendar } from '@/components/calendar/GoogleCalendarContext';
import {
    calendarEventKey,
    type GoogleEvent,
    googleCalendarColors,
    toCalendarEvent,
} from '@/components/calendar/googleCalendarEvents';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { events as eventsRoute } from '@/routes/google-calendar';

export function GoogleCalendarView({
    calendars,
    initialDate,
    initialEventId,
}: {
    calendars: GoogleCalendarInfo[];
    initialDate?: string | null;
    initialEventId?: string | null;
}) {
    let selectedDate: Temporal.PlainDate | undefined;
    try {
        if (initialDate && /^\d{4}-\d{2}-\d{2}$/.test(initialDate)) selectedDate = Temporal.PlainDate.from(initialDate);
    } catch {
        selectedDate = undefined;
    }
    const { revision, openCreate } = useGoogleCalendar();
    const [range, setRange] = useState(() => {
        const now = selectedDate ? new Date(`${selectedDate.toString()}T12:00:00`).getTime() : Date.now();
        return { start: new Date(now - 45 * 86400000).toISOString(), end: new Date(now + 45 * 86400000).toISOString() };
    });
    const [events, setEvents] = useState<{ event: GoogleEvent; calendar: GoogleCalendarInfo }[]>([]);
    const [error, setError] = useState('');
    const [selectedId, setSelectedId] = useState<string | null>(
        initialEventId && calendars.length === 1 ? calendarEventKey(calendars[0].id, initialEventId) : null,
    );
    const selected = events.find(({ event, calendar }) => calendarEventKey(calendar.id, event.id) === selectedId);
    const calendarEvents = useMemo(
        () =>
            events.flatMap(({ event, calendar }) => {
                const item = toCalendarEvent(event);
                return item ? [{ ...item, id: calendarEventKey(calendar.id, event.id), calendarId: calendar.id }] : [];
            }),
        [events],
    );
    const calendar = useCalendarApp({
        views: [createViewMonthGrid(), createViewMonthAgenda(), createViewWeek(), createViewDay()],
        defaultView: 'month-grid',
        selectedDate,
        locale: 'de-DE',
        firstDayOfWeek: 1,
        events: [],
        calendars: Object.fromEntries(
            calendars.flatMap((source, index) => {
                const colors = googleCalendarColors(source.color);
                return colors
                    ? [[source.id, { colorName: `google-${index}`, lightColors: colors, darkColors: colors }]]
                    : [];
            }),
        ),
        callbacks: {
            onClickDate(date) {
                openCreate(calendars.length === 1 ? calendars[0].id : undefined, `${date.toString()}T09:00`);
            },
            onClickAgendaDate(date) {
                openCreate(calendars.length === 1 ? calendars[0].id : undefined, `${date.toString()}T09:00`);
            },
            onClickDateTime(dateTime) {
                openCreate(
                    calendars.length === 1 ? calendars[0].id : undefined,
                    dateTime.toPlainDateTime().toString({ smallestUnit: 'minute' }),
                );
            },
            onRangeUpdate(next) {
                setRange({
                    start: next.start.toInstant().toString(),
                    end: next.end.add({ days: 1 }).toInstant().toString(),
                });
            },
            onEventClick(event, click) {
                click.stopPropagation();
                setSelectedId(String(event.id));
            },
        },
    });
    useEffect(() => {
        calendar?.events.set(calendarEvents);
    }, [calendar, calendarEvents]);
    const calendarKey = JSON.stringify(calendars);
    // biome-ignore lint/correctness/useExhaustiveDependencies: The serialized calendars track changes without refetching for new array instances.
    useEffect(() => {
        const controller = new AbortController();
        setError('');
        Promise.all(
            calendars.map(async (calendar) => {
                const response = await fetch(
                    eventsRoute.url({ query: { calendar_id: calendar.id, start: range.start, end: range.end } }),
                    {
                        headers: { Accept: 'application/json' },
                        signal: controller.signal,
                    },
                );
                if (!response.ok) throw new Error();
                const data: { events: GoogleEvent[] } = await response.json();
                return data.events.map((event) => ({ event, calendar }));
            }),
        )
            .then((results) => setEvents(results.flat()))
            .catch(() => {
                if (!controller.signal.aborted) {
                    setEvents([]);
                    setError('Termine konnten nicht geladen werden.');
                }
            });
        return () => controller.abort();
    }, [calendarKey, range, revision]);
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
                <DialogContent className="max-h-[90vh] overflow-y-auto">
                    <DialogHeader>
                        <DialogTitle>{selected?.event.summary || 'Termin'}</DialogTitle>
                        <DialogDescription className={selected?.event.location ? undefined : 'sr-only'}>
                            {selected?.event.location || 'Termindetails'}
                        </DialogDescription>
                    </DialogHeader>
                    {selected?.event.description && (
                        <p className="whitespace-pre-wrap text-sm">{selected.event.description}</p>
                    )}
                    {selected && (
                        <CalendarEventArticles
                            key={calendarEventKey(selected.calendar.id, selected.event.id)}
                            calendarId={selected.calendar.id}
                            eventId={selected.event.id}
                        />
                    )}
                </DialogContent>
            </Dialog>
        </>
    );
}

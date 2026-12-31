import { router } from '@inertiajs/react';
import { format } from 'date-fns';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { CalendarEventArticles } from '@/components/calendar/CalendarEventArticles';
import { CalendarNavigation } from '@/components/calendar/CalendarNavigation';
import { localCalendarDate } from '@/components/calendar/calendarDate';
import { type GoogleCalendarInfo, useGoogleCalendar } from '@/components/calendar/GoogleCalendarContext';
import { calendarEventKey, type GoogleEvent } from '@/components/calendar/googleCalendarEvents';
import { toReuiCalendarEvent } from '@/components/calendar/googleCalendarReuiEvents';
import { useCalendarLocalization } from '@/components/calendar/useCalendarLocalization';
import { EventCalendar } from '@/components/reui/event-calendar/event-calendar';
import { EventCalendarContent } from '@/components/reui/event-calendar/event-calendar-content';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { events as eventsRoute } from '@/routes/google-calendar';
import { calendarRequest } from './calendarRequests';
import { useCalendarEntries } from './useCalendarEntries';
import type { LocalSource } from './useCalendarSelection';

export function GoogleCalendarView({
    calendars,
    initialDate,
    initialEventId,
    localSources = [],
    onSelectEvent,
}: {
    calendars: GoogleCalendarInfo[];
    initialDate?: string | null;
    initialEventId?: string | null;
    localSources?: LocalSource[];
    onSelectEvent?: (event: GoogleEvent, calendar: GoogleCalendarInfo) => void;
}) {
    const { t: tPlan } = useTranslation('planning');

    const { locale, i18n } = useCalendarLocalization();
    const initialAnchor = (initialDate ? localCalendarDate(initialDate) : null) ?? new Date();
    const { revision, openCreate, userId } = useGoogleCalendar();
    const [range, setRange] = useState(() => ({
        start: new Date(initialAnchor.getTime() - 45 * 86400000).toISOString(),
        end: new Date(initialAnchor.getTime() + 45 * 86400000).toISOString(),
    }));
    const local = useCalendarEntries(localSources, range);
    const scope = JSON.stringify([userId, range, revision]);
    const cache = useRef({ scope, data: new Map<string, GoogleEvent[]>() });
    const [loaded, setLoaded] = useState(() => ({ scope, data: new Map<string, GoogleEvent[]>() }));
    const events = useMemo(
        () =>
            loaded.scope === scope
                ? calendars.flatMap((calendar) =>
                      (loaded.data.get(calendar.id) ?? []).map((event) => ({ event, calendar })),
                  )
                : [],
        [calendars, loaded, scope],
    );
    const [error, setError] = useState(false);
    const [selectedId, setSelectedId] = useState<string | null>(
        initialEventId && calendars.length === 1 ? calendarEventKey(calendars[0].id, initialEventId) : null,
    );
    const selected = events.find(({ event, calendar }) => calendarEventKey(calendar.id, event.id) === selectedId);
    const calendarEvents = useMemo(
        () =>
            local.events.concat(
                events.flatMap(({ event, calendar }) => {
                    const item = toReuiCalendarEvent(
                        event,
                        calendarEventKey(calendar.id, event.id),
                        calendar.color,
                        tPlan('event'),
                    );
                    return item ? [item] : [];
                }),
            ),
        [events, local.events, tPlan],
    );
    const preferred =
        calendars.find((item) => item.primary && item.writable) ?? calendars.find((item) => item.writable);
    const calendarKey = JSON.stringify(calendars);
    useEffect(() => {
        const controller = new AbortController();
        if (cache.current.scope !== scope) cache.current = { scope, data: new Map() };
        const current = cache.current;
        setError(false);
        Promise.allSettled(
            calendars.map((calendar) =>
                calendarRequest(controller.signal, async (signal) => {
                    if (current.data.has(calendar.id)) return;
                    const response = await fetch(
                        eventsRoute.url({ query: { calendar_id: calendar.id, start: range.start, end: range.end } }),
                        { headers: { Accept: 'application/json' }, signal },
                    );
                    if (!response.ok) throw new Error();
                    const data: { events: GoogleEvent[] } = await response.json();
                    if (!controller.signal.aborted) current.data.set(calendar.id, data.events);
                }),
            ),
        ).then((results) => {
            if (controller.signal.aborted) return;
            setLoaded({ scope, data: new Map(current.data) });
            setError(results.some((result) => result.status === 'rejected'));
        });
        return () => controller.abort();
    }, [calendarKey, range, scope]);
    return (
        <>
            <EventCalendar
                className="h-[min(75vh,900px)] min-h-[500px]"
                defaultDate={initialAnchor}
                defaultView="month"
                views={['month', 'week', 'day', 'agenda']}
                locale={locale}
                weekStartsOn={1}
                i18n={i18n}
                events={calendarEvents}
                interactions={{ drag: false, resize: false, selectSlot: false }}
                onRangeChange={({ range: next }) => {
                    const start = next.start.toISOString();
                    const end = next.end.toISOString();
                    setRange((current) => (current.start === start && current.end === end ? current : { start, end }));
                }}
                onSlotClick={
                    onSelectEvent || !calendars.length
                        ? undefined
                        : (slot) =>
                              openCreate(
                                  preferred?.id,
                                  slot.allDay
                                      ? `${format(slot.date, 'yyyy-MM-dd')}T09:00`
                                      : format(slot.date, "yyyy-MM-dd'T'HH:mm"),
                              )
                }
                onEventClick={(occurrence, click) => {
                    click.stopPropagation();
                    const data = occurrence.event.data;
                    if (data && typeof data === 'object' && 'url' in data && typeof data.url === 'string') {
                        router.visit(data.url);
                        return;
                    }
                    if (onSelectEvent) {
                        const item = events.find(
                            ({ event, calendar }) => calendarEventKey(calendar.id, event.id) === occurrence.event.id,
                        );
                        if (item) onSelectEvent(item.event, item.calendar);
                    } else {
                        setSelectedId(occurrence.event.id);
                    }
                }}
            >
                <CalendarNavigation />
                <EventCalendarContent />
            </EventCalendar>
            {local.failed && (
                <p role="alert" className="mt-3 text-sm text-destructive">
                    {tPlan('localLoadFailed')}
                </p>
            )}
            {error && (
                <p role="alert" className="mt-3 text-sm text-destructive">
                    {tPlan('eventsFailed')}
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
                        <DialogTitle>{selected?.event.summary || tPlan('event')}</DialogTitle>
                        <DialogDescription className={selected?.event.location ? undefined : 'sr-only'}>
                            {selected?.event.location || tPlan('eventDetails')}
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

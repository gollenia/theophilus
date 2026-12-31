import { Link, usePage } from '@inertiajs/react';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { upcomingEventsCache } from '@/components/calendar/calendarDataCache';
import { useGoogleCalendar } from '@/components/calendar/GoogleCalendarContext';
import { GoogleCalendarList } from '@/components/calendar/GoogleCalendarList';
import type { GoogleEvent } from '@/components/calendar/googleCalendarEvents';
import { eventDate, formatEventStart, nextEvents, type UpcomingEvent } from '@/components/calendar/upcomingEvents';
import { SidebarSection } from '@/components/workspace/SidebarSection';
import { useLocalization } from '@/i18n';
import { index as calendarIndex, upcoming } from '@/routes/google-calendar';
import { index as calendarSettings } from '@/routes/settings/google-calendar';
import { calendarRefresh, calendarRequest } from './calendarRequests';

export function GoogleCalendarSidebar() {
    const { component } = usePage();
    return component === 'calendar/index' ? <GoogleCalendarList /> : <UpcomingEventsSidebar />;
}

function UpcomingEventsSidebar() {
    const { t } = useTranslation('navigation');
    const { regional_format: region } = useLocalization();
    const { connected, userId, calendars, loading, error, revision } = useGoogleCalendar();
    const cacheKey = JSON.stringify([userId, calendars]);
    const [eventState, setEventState] = useState<{ key: string; data: UpcomingEvent[]; partial?: boolean }>(() => ({
        key: cacheKey,
        ...((connected && userId !== null ? upcomingEventsCache.read(cacheKey) : undefined) ?? { data: [] }),
    }));
    const events = connected && eventState.key === cacheKey ? eventState.data : [];
    const [eventsLoading, setEventsLoading] = useState(false);
    const [eventsError, setEventsError] = useState(false);
    const [refresh, setRefresh] = useState(0);

    useEffect(() => {
        if (!connected) return;
        const update = () => setRefresh((value) => value + 1);
        return calendarRefresh(update, 750);
    }, [connected]);

    useEffect(() => {
        if (!connected || userId === null || calendars.length === 0) {
            setEventsLoading(false);
            setEventsError(false);
            return;
        }
        const controller = new AbortController();
        const cached = upcomingEventsCache.read(cacheKey);
        setEventState({ key: cacheKey, ...(cached ?? { data: [] }) });
        setEventsLoading(!cached);
        setEventsError(false);
        upcomingEventsCache
            .load(
                cacheKey,
                async (signal) => {
                    const results = await Promise.allSettled(
                        calendars.map((calendar) =>
                            calendarRequest(signal, async (requestSignal) => {
                                const response = await fetch(upcoming.url({ query: { calendar_id: calendar.id } }), {
                                    signal: requestSignal,
                                    headers: { Accept: 'application/json' },
                                });
                                if (!response.ok) throw new Error();
                                const data: { events: GoogleEvent[] } = await response.json();
                                return data.events.map((event) => ({ event, calendar }));
                            }),
                        ),
                    );
                    signal.throwIfAborted();
                    const successes = results.filter((result) => result.status === 'fulfilled');
                    if (!successes.length) throw new Error();
                    return {
                        data: nextEvents(successes.flatMap((result) => result.value)),
                        partial: successes.length < results.length,
                    };
                },
                controller.signal,
            )
            .then((events) => {
                if (!controller.signal.aborted) setEventState({ key: cacheKey, ...events });
            })
            .catch(() => {
                if (!controller.signal.aborted) setEventsError(true);
            })
            .finally(() => {
                if (!controller.signal.aborted) setEventsLoading(false);
            });
        return () => {
            controller.abort();
        };
    }, [connected, userId, cacheKey, revision, refresh]);

    return (
        <SidebarSection title={t('events.title')} sectionKey="appointments">
            {connected && !error && !eventsError && eventState.key === cacheKey && eventState.partial && (
                <p role="status" className="px-2.5 py-1 text-xs text-muted-foreground">
                    {t('events.partial')}
                </p>
            )}
            {!connected ? (
                <Link
                    href={calendarSettings()}
                    className="block px-2.5 py-1 text-xs text-muted-foreground hover:underline max-md:flex max-md:items-center"
                >
                    {t('events.connect')}
                </Link>
            ) : error || eventsError ? (
                <p role="alert" className="px-2.5 py-1 text-xs mobile-nav:text-sm text-destructive">
                    {error || t('events.failed')}
                </p>
            ) : (loading || eventsLoading) && events.length === 0 ? (
                <p className="px-2.5 py-1 text-xs mobile-nav:text-sm text-muted-foreground">{t('events.loading')}</p>
            ) : events.length ? (
                <nav aria-label={t('events.upcoming')} className="mt-2 grid gap-0.5">
                    {events.map(({ event, calendar }) => (
                        <Link
                            key={`${calendar.id}:${event.id}`}
                            href={calendarIndex.url({
                                query: { calendar: calendar.id, date: eventDate(event), event: event.id },
                            })}
                            className="flex min-w-0 items-center gap-2 rounded-md px-2.5 py-1.5 hover:bg-accent/50 mobile-nav:gap-3 mobile-nav:py-3"
                        >
                            <span
                                className="size-2.5 shrink-0 rounded-sm bg-muted-foreground mobile-nav:size-3.5"
                                style={calendar.color ? { backgroundColor: calendar.color } : undefined}
                            />
                            <span className="min-w-0 flex-1 truncate text-sm mobile-nav:text-[17px] mobile-nav:leading-6">
                                {event.summary || t('events.event')}
                            </span>
                            <span className="shrink-0 text-xs text-muted-foreground mobile-nav:text-[15px] mobile-nav:tabular-nums">
                                {formatEventStart(event, undefined, region)}
                            </span>
                        </Link>
                    ))}
                </nav>
            ) : (
                <p className="px-2.5 py-1 text-xs mobile-nav:text-sm text-muted-foreground">{t('events.empty')}</p>
            )}
        </SidebarSection>
    );
}

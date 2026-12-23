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

export function GoogleCalendarSidebar() {
    const { component } = usePage();
    return component === 'calendar/index' ? <GoogleCalendarList /> : <UpcomingEventsSidebar />;
}

function UpcomingEventsSidebar() {
    const { t } = useTranslation('navigation');
    const { regional_format: region } = useLocalization();
    const { connected, userId, calendars, loading, error, revision } = useGoogleCalendar();
    const cacheKey = JSON.stringify([userId, calendars]);
    const [eventState, setEventState] = useState<{ key: string; data: UpcomingEvent[] }>(() => ({
        key: cacheKey,
        data: connected && userId !== null ? (upcomingEventsCache.read(cacheKey) ?? []) : [],
    }));
    const events = connected && eventState.key === cacheKey ? eventState.data : [];
    const [eventsLoading, setEventsLoading] = useState(false);
    const [eventsError, setEventsError] = useState(false);
    const [refresh, setRefresh] = useState(0);

    useEffect(() => {
        if (!connected) return;
        const update = () => setRefresh((value) => value + 1);
        const timer = window.setInterval(update, 5 * 60 * 1000);
        window.addEventListener('focus', update);
        return () => {
            window.clearInterval(timer);
            window.removeEventListener('focus', update);
        };
    }, [connected]);

    // biome-ignore lint/correctness/useExhaustiveDependencies: The cache key tracks calendar contents; revision and refresh trigger revalidation.
    useEffect(() => {
        if (!connected || userId === null || calendars.length === 0) {
            setEventsLoading(false);
            setEventsError(false);
            return;
        }
        let active = true;
        const cached = upcomingEventsCache.read(cacheKey);
        setEventState({ key: cacheKey, data: cached ?? [] });
        setEventsLoading(!cached);
        setEventsError(false);
        upcomingEventsCache
            .load(cacheKey, async () => {
                const results = await Promise.all(
                    calendars.map(async (calendar) => {
                        const response = await fetch(upcoming.url({ query: { calendar_id: calendar.id } }), {
                            headers: { Accept: 'application/json' },
                        });
                        if (!response.ok) throw new Error();
                        const data: { events: GoogleEvent[] } = await response.json();
                        return data.events.map((event) => ({ event, calendar }));
                    }),
                );
                return nextEvents(results.flat());
            })
            .then((events) => {
                if (active) setEventState({ key: cacheKey, data: events });
            })
            .catch(() => {
                if (active) setEventsError(true);
            })
            .finally(() => {
                if (active) setEventsLoading(false);
            });
        return () => {
            active = false;
        };
    }, [connected, userId, cacheKey, revision, refresh]);

    return (
        <SidebarSection title={t('events.title')} sectionKey="appointments">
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

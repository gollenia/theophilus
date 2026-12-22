import { Link, usePage } from '@inertiajs/react';
import { CalendarDays } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useGoogleCalendar } from '@/components/calendar/GoogleCalendarContext';
import { SidebarSection } from '@/components/workspace/SidebarSection';
import { index as calendarIndex } from '@/routes/google-calendar';
import { index as calendarSettings } from '@/routes/settings/google-calendar';

export function GoogleCalendarList() {
    const { t } = useTranslation('navigation');
    const { connected, calendars, loading, error } = useGoogleCalendar();
    const page = usePage();
    const params = new URL(page.url, 'http://localhost').searchParams;
    const selected = params.get('calendar');
    const showAll = params.get('all') === '1' || !selected;

    return (
        <SidebarSection title={t('sidebar.calendar')} sectionKey="calendars">
            {!connected ? (
                <Link
                    href={calendarSettings()}
                    className="block px-2.5 py-1 text-xs text-muted-foreground hover:underline"
                >
                    {t('events.connect')}
                </Link>
            ) : error ? (
                <p role="alert" className="px-2.5 py-1 text-xs text-destructive">
                    {error}
                </p>
            ) : loading && calendars.length === 0 ? (
                <p className="px-2.5 py-1 text-xs text-muted-foreground">{t('events.calendarsLoading')}</p>
            ) : calendars.length ? (
                <nav aria-label={t('sidebar.calendar')} className="mt-2 grid gap-0.5">
                    <Link
                        href={calendarIndex.url({ query: { all: '1' } })}
                        aria-current={showAll ? 'page' : undefined}
                        className={`flex min-w-0 items-center gap-2 rounded-md px-2.5 py-1.5 text-sm hover:bg-accent/50 ${showAll ? 'bg-accent font-medium' : ''}`}
                    >
                        <CalendarDays className="size-4 shrink-0 text-muted-foreground" />
                        <span className="truncate">{t('events.all')}</span>
                    </Link>
                    {calendars.map((calendar) => (
                        <Link
                            key={calendar.id}
                            href={calendarIndex.url({ query: { calendar: calendar.id } })}
                            aria-current={!showAll && selected === calendar.id ? 'page' : undefined}
                            className={`flex min-w-0 items-center gap-2 rounded-md px-2.5 py-1.5 text-sm hover:bg-accent/50 ${!showAll && selected === calendar.id ? 'bg-accent font-medium' : ''}`}
                        >
                            <span
                                className="size-2.5 shrink-0 rounded-sm bg-muted-foreground"
                                style={calendar.color ? { backgroundColor: calendar.color } : undefined}
                            />
                            <span className="truncate">{calendar.name}</span>
                        </Link>
                    ))}
                </nav>
            ) : (
                <p className="px-2.5 py-1 text-xs text-muted-foreground">{t('events.none')}</p>
            )}
        </SidebarSection>
    );
}

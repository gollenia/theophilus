import { Link, usePage } from '@inertiajs/react';
import { CalendarDays } from 'lucide-react';
import { useGoogleCalendar } from '@/components/calendar/GoogleCalendarContext';
import { SidebarSection } from '@/components/workspace/SidebarSection';
import { index as calendarIndex } from '@/routes/google-calendar';
import { index as calendarSettings } from '@/routes/settings/google-calendar';

export function GoogleCalendarSidebar() {
    const { connected, calendars, loading, error } = useGoogleCalendar();
    const page = usePage();
    const selected = new URL(page.url, 'http://localhost').searchParams.get('calendar');
    return (
        <SidebarSection title="Termine" sectionKey="appointments">
            {!connected ? (
                <Link
                    href={calendarSettings()}
                    className="block px-2.5 py-1 text-xs text-muted-foreground hover:underline"
                >
                    Google Kalender verbinden
                </Link>
            ) : loading && calendars.length === 0 ? (
                <p className="px-2.5 py-1 text-xs text-muted-foreground">Kalender werden geladen …</p>
            ) : error ? (
                <p className="px-2.5 py-1 text-xs text-destructive">{error}</p>
            ) : (
                <nav aria-label="Kalender" className="mt-2 grid gap-0.5">
                    {calendars.map((calendar) => (
                        <Link
                            key={calendar.id}
                            href={calendarIndex.url({ query: { calendar: calendar.id } })}
                            aria-current={
                                page.component === 'calendar/index' && selected === calendar.id ? 'page' : undefined
                            }
                            className={`flex min-w-0 items-center gap-2 rounded-md px-2.5 py-1 text-sm hover:bg-accent/50 ${page.component === 'calendar/index' && selected === calendar.id ? 'bg-accent font-medium' : ''}`}
                        >
                            {calendar.color ? (
                                <span
                                    className="size-3 shrink-0 rounded-full"
                                    style={{ backgroundColor: calendar.color }}
                                />
                            ) : (
                                <CalendarDays className="size-4 shrink-0 text-muted-foreground" />
                            )}
                            <span className="truncate">{calendar.name}</span>
                        </Link>
                    ))}
                    {!calendars.length && (
                        <p className="px-2.5 py-1 text-xs text-muted-foreground">Keine Kalender gefunden.</p>
                    )}
                </nav>
            )}
        </SidebarSection>
    );
}

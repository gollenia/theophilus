import { Head, Link, router, usePage } from '@inertiajs/react';
import { CalendarPlus } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useGoogleCalendar } from '@/components/calendar/GoogleCalendarContext';
import { GoogleCalendarView } from '@/components/calendar/GoogleCalendarView';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { WorkspaceShell, type WorkspaceSummary } from '@/components/workspace/WorkspaceShell';
import { index as calendarIndex } from '@/routes/google-calendar';
import { index as calendarSettings } from '@/routes/settings/google-calendar';

function CalendarContent() {
    const { t: tPlan } = useTranslation('planning');

    const { connected, calendars, loading, error, openCreate } = useGoogleCalendar();
    const page = usePage();
    const params = new URL(page.url, 'http://localhost').searchParams;
    const requested = params.get('calendar');
    const showAll = params.get('all') === '1' || !requested;
    const date = params.get('date');
    const event = params.get('event');
    const selected = showAll ? undefined : calendars.find((calendar) => calendar.id === requested);
    return (
        <main className="space-y-5 p-4 max-md:space-y-2 max-md:px-2 md:p-8">
            <div className="flex flex-wrap items-center justify-between gap-3 max-md:gap-2 max-md:px-2">
                <h1 className="text-xl font-semibold max-md:min-w-0 max-md:flex-1 max-md:truncate">
                    {showAll ? tPlan('allCalendars') : (selected?.name ?? tPlan('events'))}
                </h1>
                {connected && calendars.length > 0 && (
                    <Select
                        items={{
                            all: tPlan('all'),
                            ...Object.fromEntries(
                                calendars.map((calendar) => [`calendar:${calendar.id}`, calendar.name]),
                            ),
                        }}
                        value={showAll ? 'all' : selected ? `calendar:${selected.id}` : null}
                        onValueChange={(value) => {
                            if (value === 'all') router.visit(calendarIndex.url({ query: { all: '1' } }));
                            else if (value?.startsWith('calendar:'))
                                router.visit(calendarIndex.url({ query: { calendar: value.slice(9) } }));
                        }}
                    >
                        <SelectTrigger className="max-md:h-11 max-md:max-w-1/3" aria-label={tPlan('selectCalendar')}>
                            <SelectValue placeholder={tPlan('selectCalendar')} />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="all">{tPlan('all')}</SelectItem>
                            {calendars.map((calendar) => (
                                <SelectItem key={calendar.id} value={`calendar:${calendar.id}`}>
                                    {calendar.name}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                )}
                {connected && (
                    <Button className="max-md:size-11" onClick={() => openCreate(selected ? selected.id : undefined)}>
                        <CalendarPlus className="max-md:size-5" />
                        <span className="max-md:sr-only">{tPlan('newEvent')}</span>
                    </Button>
                )}
            </div>
            {!connected ? (
                <Link className="text-sm text-muted-foreground hover:underline" href={calendarSettings()}>
                    {tPlan('connect')}
                </Link>
            ) : loading && !calendars.length ? (
                <p className="text-sm text-muted-foreground">{tPlan('loadingCalendars')}</p>
            ) : error ? (
                <p role="alert" className="text-sm text-destructive">
                    {error}
                </p>
            ) : null}
            {showAll || selected ? (
                <GoogleCalendarView
                    key={JSON.stringify([
                        showAll,
                        (showAll ? calendars : selected ? [selected] : []).map((item) => [item.id, item.color]),
                        date,
                        event,
                    ])}
                    calendars={showAll ? calendars : selected ? [selected] : []}
                    includeLocal={showAll}
                    initialDate={date}
                    initialEventId={event}
                />
            ) : (
                !loading && !error && <p className="text-sm text-muted-foreground">{tPlan('unavailable')}</p>
            )}
        </main>
    );
}

export default function CalendarIndex({ workspaces }: { workspaces: WorkspaceSummary[] }) {
    const { t: tPlan } = useTranslation('planning');

    return (
        <WorkspaceShell workspaces={workspaces}>
            <Head title={tPlan('events')} />
            <CalendarContent />
        </WorkspaceShell>
    );
}

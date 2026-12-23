import { Head, Link, usePage } from '@inertiajs/react';
import { CalendarPlus } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useGoogleCalendar } from '@/components/calendar/GoogleCalendarContext';
import { GoogleCalendarView } from '@/components/calendar/GoogleCalendarView';
import { Button } from '@/components/ui/button';
import { WorkspaceShell, type WorkspaceSummary } from '@/components/workspace/WorkspaceShell';
import { index as calendarSettings } from '@/routes/settings/google-calendar';

function CalendarContent() {
    const { t: tPlan } = useTranslation('planning');

    const { t } = useTranslation('navigation');
    const { connected, calendars, selection, loading, error, openCreate } = useGoogleCalendar();
    const page = usePage();
    const params = new URL(page.url, 'http://localhost').searchParams;
    const { visible, requested, local, allVisible, count } = selection;
    const preferred = visible.find((item) => item.primary && item.writable) ?? visible.find((item) => item.writable);
    const date = params.get('date');
    const event = params.get('event');

    return (
        <main className="space-y-5 p-4 max-md:space-y-2 max-md:px-2 md:p-8">
            <div className="flex flex-wrap items-center justify-between gap-3 max-md:gap-2 max-md:px-2">
                <h1 className="text-xl font-semibold max-md:min-w-0 max-md:flex-1 max-md:truncate">
                    {allVisible
                        ? tPlan('allCalendars')
                        : count === 1 && visible.length
                          ? visible[0].name
                          : t('sidebar.calendar')}
                </h1>
                {connected && (
                    <Button className="max-md:size-11" onClick={() => openCreate(preferred?.id)}>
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
            {!requested || visible.length ? (
                <GoogleCalendarView
                    key={date}
                    calendars={visible}
                    localSources={local}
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

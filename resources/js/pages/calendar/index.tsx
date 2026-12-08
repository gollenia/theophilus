import { Head, Link, usePage } from '@inertiajs/react';
import { CalendarPlus } from 'lucide-react';
import { useGoogleCalendar } from '@/components/calendar/GoogleCalendarContext';
import { GoogleCalendarView } from '@/components/calendar/GoogleCalendarView';
import { Button } from '@/components/ui/button';
import { WorkspaceShell, type WorkspaceSummary } from '@/components/workspace/WorkspaceShell';
import { index as calendarSettings } from '@/routes/settings/google-calendar';

function CalendarContent() {
    const { connected, calendars, loading, error, openCreate } = useGoogleCalendar();
    const page = usePage();
    const requested = new URL(page.url, 'http://localhost').searchParams.get('calendar');
    const selected =
        calendars.find((calendar) => calendar.id === requested) ??
        (requested ? undefined : (calendars.find((calendar) => calendar.primary) ?? calendars[0]));
    return (
        <main className="space-y-5 p-4 sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <h1 className="text-xl font-semibold">{selected?.name ?? 'Termine'}</h1>
                {connected && (
                    <Button onClick={() => openCreate(selected?.id)}>
                        <CalendarPlus /> Neuer Termin
                    </Button>
                )}
            </div>
            {!connected ? (
                <div className="space-y-3">
                    <p className="text-sm text-muted-foreground">
                        Verbinde dein Google-Konto, um Kalender und Termine zu sehen.
                    </p>
                    <Button render={<Link href={calendarSettings()} />}>Google Kalender verbinden</Button>
                </div>
            ) : loading && !calendars.length ? (
                <p className="text-sm text-muted-foreground">Kalender werden geladen …</p>
            ) : error ? (
                <p role="alert" className="text-sm text-destructive">
                    {error}
                </p>
            ) : selected ? (
                <GoogleCalendarView key={selected.id} calendarId={selected.id} />
            ) : (
                <p className="text-sm text-muted-foreground">Dieser Kalender ist nicht verfügbar.</p>
            )}
        </main>
    );
}

export default function CalendarIndex({ workspaces }: { workspaces: WorkspaceSummary[] }) {
    return (
        <WorkspaceShell workspaces={workspaces}>
            <Head title="Termine" />
            <CalendarContent />
        </WorkspaceShell>
    );
}

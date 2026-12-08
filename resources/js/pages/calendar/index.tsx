import { Head, Link, router, usePage } from '@inertiajs/react';
import { CalendarPlus } from 'lucide-react';
import { useGoogleCalendar } from '@/components/calendar/GoogleCalendarContext';
import { GoogleCalendarView } from '@/components/calendar/GoogleCalendarView';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { WorkspaceShell, type WorkspaceSummary } from '@/components/workspace/WorkspaceShell';
import { index as calendarIndex } from '@/routes/google-calendar';
import { index as calendarSettings } from '@/routes/settings/google-calendar';

function CalendarContent() {
    const { connected, calendars, loading, error, openCreate } = useGoogleCalendar();
    const page = usePage();
    const params = new URL(page.url, 'http://localhost').searchParams;
    const requested = params.get('calendar');
    const showAll = params.get('all') === '1';
    const date = params.get('date');
    const event = params.get('event');
    const selected = showAll
        ? undefined
        : (calendars.find((calendar) => calendar.id === requested) ??
          (requested ? undefined : (calendars.find((calendar) => calendar.primary) ?? calendars[0])));
    return (
        <main className="space-y-5 p-4 sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <h1 className="text-xl font-semibold">{showAll ? 'Alle Kalender' : (selected?.name ?? 'Termine')}</h1>
                {connected && calendars.length > 0 && (
                    <Select
                        items={{
                            all: 'Alle',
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
                        <SelectTrigger aria-label="Kalender auswählen">
                            <SelectValue placeholder="Kalender auswählen" />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="all">Alle</SelectItem>
                            {calendars.map((calendar) => (
                                <SelectItem key={calendar.id} value={`calendar:${calendar.id}`}>
                                    {calendar.name}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                )}
                {connected && (
                    <Button onClick={() => openCreate(selected ? selected.id : undefined)}>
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
            ) : (showAll && calendars.length > 0) || selected ? (
                <GoogleCalendarView
                    key={JSON.stringify([
                        showAll,
                        (showAll ? calendars : selected ? [selected] : []).map((item) => [item.id, item.color]),
                        date,
                        event,
                    ])}
                    calendars={showAll ? calendars : selected ? [selected] : []}
                    initialDate={date}
                    initialEventId={event}
                />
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

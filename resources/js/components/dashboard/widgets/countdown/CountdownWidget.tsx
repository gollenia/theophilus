import i18n from 'i18next';
import { Hourglass } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { localCalendarDate } from '@/components/calendar/calendarDate';
import { calendarRefresh, calendarRequest } from '@/components/calendar/calendarRequests';
import { useGoogleCalendar } from '@/components/calendar/GoogleCalendarContext';
import { csrfHeaders } from '@/components/views/table/propertyValueApi';
import { useFormatters } from '@/i18n';
import { createRequestCache } from '@/lib/requestCache';
import { show } from '@/routes/google-calendar/countdown';
import type { DashboardTable } from '../../DashboardWidgetContent';
import type { Widget } from '../../dashboardTypes';
import { countdownParts, formatCountdownDate, nextCountdownEntry } from './countdown';

export const countdownWidgetHeader = {
    get defaultTitle() {
        return i18n.t('dashboard:countdown');
    },
    icon: Hourglass,
};
type GoogleResult =
    | { state: 'available'; title: string; start: string; all_day_date: string | null; recurring: boolean }
    | { state: 'no_next' };

// Only share concurrent requests. Focus and recurring-event changes require fresh data.
const events = createRequestCache<GoogleResult>(0);
export function CountdownWidget({
    widget,
    dashboardTables,
}: {
    widget: Widget;
    dashboardTables: Record<string, DashboardTable>;
}) {
    const { region } = useFormatters();
    const { t: tDash } = useTranslation('dashboard');

    const config = widget.countdown;
    const { connected, userId, revision } = useGoogleCalendar();
    const [remote, setRemote] = useState<{ key: string; result: GoogleResult | null; error: boolean } | null>(null);
    const [refresh, setRefresh] = useState(0);
    const [now, setNow] = useState(() => Date.now());
    const reference = config?.source === 'google' ? config.reference : null;
    const remoteKey = JSON.stringify([userId, reference, revision, refresh]);
    const current = remote?.key === remoteKey && connected ? remote : null;
    useEffect(() => {
        if (!reference || !connected || userId === null) return;
        const controller = new AbortController();
        setRemote(null);
        events
            .load(
                JSON.stringify([userId, reference, revision]),
                (parent) =>
                    calendarRequest(parent, async (signal) => {
                        const response = await fetch(show.url(), {
                            signal,
                            method: 'POST',
                            headers: csrfHeaders(),
                            body: JSON.stringify({ reference }),
                        });
                        if (!response.ok) throw new Error();
                        return (await response.json()) as GoogleResult;
                    }),
                controller.signal,
            )
            .then((result) => {
                if (!controller.signal.aborted) setRemote({ key: remoteKey, result, error: false });
            })
            .catch(() => {
                if (!controller.signal.aborted) setRemote({ key: remoteKey, result: null, error: true });
            });
        return () => controller.abort();
    }, [reference, connected, userId, remoteKey, revision]);
    useEffect(() => {
        const timer = window.setInterval(() => setNow(Date.now()), 1000);
        return () => window.clearInterval(timer);
    }, []);
    useEffect(() => {
        if (!reference || !connected) return;
        return calendarRefresh(() => setRefresh((value) => value + 1), 1250);
    }, [reference, connected]);
    const event = current?.result?.state === 'available' ? current.result : null;
    useEffect(() => {
        if (!event?.recurring) return;
        const remaining = new Date(event.start).getTime() - Date.now();
        if (!Number.isFinite(remaining)) return;
        const timer = window.setTimeout(
            () => setRefresh((value) => value + 1),
            Math.min(2147483647, Math.max(1000, remaining + 1000)),
        );
        return () => window.clearTimeout(timer);
    }, [event]);
    const table = dashboardTables[String(widget.collection_id)];
    const entry =
        config?.source === 'collection'
            ? config.entry_id
                ? table?.entries.find((item) => item.id === config.entry_id)
                : config.property_id
                  ? nextCountdownEntry(table?.entries ?? [], config.property_id, now)
                  : undefined
            : undefined;
    const value = entry?.property_values.find((item) => item.property_id === config?.property_id)?.value_date;
    const target =
        config?.source === 'collection'
            ? value
                ? localCalendarDate(value.slice(0, 10))
                : null
            : config?.source === 'manual'
              ? config.target_at
                  ? new Date(config.target_at)
                  : null
              : event
                ? new Date(event.start)
                : null;
    const validTarget = target && Number.isFinite(target.getTime()) ? target : null;
    const parts = validTarget ? countdownParts(validTarget.getTime(), now) : null;
    const title = config?.source === 'collection' ? entry?.title || tDash('untitled') : event?.title;
    if (
        !config ||
        (config.source === 'google' && !reference) ||
        (config.source === 'manual' && !config.target_at) ||
        (config.source === 'collection' && (!widget.collection_id || !config.property_id))
    )
        return <p className="text-sm text-muted-foreground">{tDash('setTarget')}</p>;
    if (config.source === 'google' && !connected)
        return <p className="text-sm text-muted-foreground">{tDash('connectCalendar')}</p>;
    if (config.source === 'google' && !current)
        return <p className="text-sm text-muted-foreground">{tDash('loadingEvent')}</p>;
    if (config.source === 'collection' && !table)
        return <p className="text-sm text-muted-foreground">{tDash('loadingCollection')}</p>;
    if (config.source === 'collection' && !config.entry_id && !entry)
        return <p className="text-sm text-muted-foreground">{tDash('noUpcoming')}</p>;
    if (current?.error || (config.source === 'collection' && !entry))
        return <p className="text-sm text-muted-foreground">{tDash('eventMissing')}</p>;
    if (current?.result?.state === 'no_next') return <p className="text-sm text-muted-foreground">{tDash('noNext')}</p>;
    if (!validTarget) return <p className="text-sm text-muted-foreground">{tDash('invalidDate')}</p>;
    return (
        <div className="flex flex-col gap-3">
            {title && <p className="text-sm text-muted-foreground">{title}</p>}
            <p className="text-sm text-muted-foreground">
                <time
                    dateTime={
                        event?.all_day_date ??
                        (config.source === 'collection' ? value?.slice(0, 10) : validTarget.toISOString())
                    }
                >
                    {formatCountdownDate(
                        validTarget,
                        config.source === 'collection' || Boolean(event?.all_day_date),
                        event?.all_day_date,
                        region,
                    )}
                </time>
            </p>
            {parts ? (
                <div className="flex flex-wrap gap-4">
                    {(
                        [
                            [tDash('days'), parts.days],
                            [tDash('hours'), parts.hours],
                            [tDash('minutes'), parts.minutes],
                            [tDash('seconds'), parts.seconds],
                        ] as const
                    ).map(([label, amount]) => (
                        <div key={label} className="flex flex-col">
                            <span className="text-2xl font-semibold tabular-nums">{amount}</span>
                            <span className="text-xs text-muted-foreground">{label}</span>
                        </div>
                    ))}
                </div>
            ) : (
                <p className="font-medium">{tDash('reached')}</p>
            )}
        </div>
    );
}

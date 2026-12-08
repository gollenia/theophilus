import { usePage } from '@inertiajs/react';
import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { calendars as calendarsRoute } from '@/routes/google-calendar';

export type GoogleCalendarInfo = {
    id: string;
    name: string;
    primary: boolean;
    writable: boolean;
    color: string | null;
};

type CalendarContext = {
    connected: boolean;
    calendars: GoogleCalendarInfo[];
    loading: boolean;
    error: string;
    revision: number;
    refresh: () => void;
    openCreate: (calendarId?: string, start?: string) => void;
    createOpen: boolean;
    setCreateOpen: (open: boolean) => void;
    selectedCalendarId: string | undefined;
    initialStart: string | undefined;
};

const Context = createContext<CalendarContext | null>(null);

export function GoogleCalendarProvider({ children }: { children: ReactNode }) {
    const connected = usePage<{ googleCalendarConnected?: boolean }>().props.googleCalendarConnected ?? false;
    const [calendars, setCalendars] = useState<GoogleCalendarInfo[]>([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [revision, setRevision] = useState(0);
    const [createOpen, setCreateOpen] = useState(false);
    const [selectedCalendarId, setSelectedCalendarId] = useState<string>();
    const [initialStart, setInitialStart] = useState<string>();
    const refresh = useCallback(() => setRevision((value) => value + 1), []);
    const openCreate = useCallback((calendarId?: string, start?: string) => {
        setSelectedCalendarId(calendarId);
        setInitialStart(start);
        setCreateOpen(true);
    }, []);
    // biome-ignore lint/correctness/useExhaustiveDependencies: Reload after a calendar event is created.
    useEffect(() => {
        if (!connected) {
            setCalendars([]);
            setError('');
            return;
        }
        const controller = new AbortController();
        setLoading(true);
        setError('');
        fetch(calendarsRoute.url(), { headers: { Accept: 'application/json' }, signal: controller.signal })
            .then((response) => {
                if (!response.ok) throw new Error();
                return response.json();
            })
            .then((data: { calendars: GoogleCalendarInfo[] }) => setCalendars(data.calendars))
            .catch(() => {
                if (!controller.signal.aborted) setError('Kalender konnten nicht geladen werden.');
            })
            .finally(() => {
                if (!controller.signal.aborted) setLoading(false);
            });
        return () => controller.abort();
    }, [connected, revision]);
    const value = useMemo(
        () => ({
            connected,
            calendars,
            loading,
            error,
            revision,
            refresh,
            openCreate,
            createOpen,
            setCreateOpen,
            selectedCalendarId,
            initialStart,
        }),
        [
            connected,
            calendars,
            loading,
            error,
            revision,
            refresh,
            openCreate,
            createOpen,
            selectedCalendarId,
            initialStart,
        ],
    );
    return <Context.Provider value={value}>{children}</Context.Provider>;
}

export function useGoogleCalendar() {
    const context = useContext(Context);
    if (!context) throw new Error('GoogleCalendarProvider fehlt.');
    return context;
}

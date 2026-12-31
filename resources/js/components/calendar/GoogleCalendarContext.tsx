import { usePage } from '@inertiajs/react';
import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { calendarListCache, clearCalendarData } from '@/components/calendar/calendarDataCache';
import { calendars as calendarsRoute } from '@/routes/google-calendar';
import { calendarRefresh, calendarRequest } from './calendarRequests';

import { useCalendarSelection } from './useCalendarSelection';

export type GoogleCalendarInfo = {
    id: string;
    name: string;
    primary: boolean;
    writable: boolean;
    color: string | null;
};

type CalendarContext = {
    connected: boolean;
    userId: number | null;
    calendars: GoogleCalendarInfo[];
    selection: ReturnType<typeof useCalendarSelection>;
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
const emptyCalendars: GoogleCalendarInfo[] = [];

export function GoogleCalendarProvider({ children }: { children: ReactNode }) {
    const { t } = useTranslation('navigation');
    const page = usePage<{ googleCalendarConnected?: boolean; auth: { user: { id: number } | null } }>();
    const connected = page.props.googleCalendarConnected ?? false;
    const userId = page.props.auth.user?.id ?? null;
    const [calendarState, setCalendarState] = useState<{ userId: number | null; data: GoogleCalendarInfo[] }>(() => ({
        userId,
        data: connected && userId !== null ? (calendarListCache.read(String(userId)) ?? []) : [],
    }));
    const calendars = calendarState.userId === userId && connected ? calendarState.data : emptyCalendars;
    const selection = useCalendarSelection(userId, calendars, page.component === 'calendar/index' ? page.url : '');
    const [loading, setLoading] = useState(false);
    const [failed, setFailed] = useState(false);
    const error = failed ? t('events.calendarsFailed') : '';
    const [revision, setRevision] = useState(0);
    const [revalidation, setRevalidation] = useState(0);
    const [createOpen, setCreateOpen] = useState(false);
    const [selectedCalendarId, setSelectedCalendarId] = useState<string>();
    const [initialStart, setInitialStart] = useState<string>();
    const refresh = useCallback(() => {
        clearCalendarData();
        setRevision((value) => value + 1);
    }, []);
    const openCreate = useCallback((calendarId?: string, start?: string) => {
        setSelectedCalendarId(calendarId);
        setInitialStart(start);
        setCreateOpen(true);
    }, []);
    useEffect(() => {
        if (!connected) return;
        const update = () => setRevalidation((value) => value + 1);
        return calendarRefresh(update, 250);
    }, [connected]);
    useEffect(() => {
        if (!connected || userId === null) {
            clearCalendarData();
            setCalendarState({ userId, data: [] });
            setFailed(false);
            setLoading(false);
            return;
        }
        const controller = new AbortController();
        const key = String(userId);
        const cached = calendarListCache.read(key);
        setCalendarState({ userId, data: cached ?? [] });
        setLoading(!cached);
        setFailed(false);
        calendarListCache
            .load(
                key,
                (parent) =>
                    calendarRequest(parent, async (signal) => {
                        const response = await fetch(calendarsRoute.url(), {
                            signal,
                            headers: { Accept: 'application/json' },
                        });
                        if (!response.ok) throw new Error();
                        const data: { calendars: GoogleCalendarInfo[] } = await response.json();
                        return data.calendars;
                    }),
                controller.signal,
            )
            .then((data) => {
                if (!controller.signal.aborted) setCalendarState({ userId, data });
            })
            .catch(() => {
                if (!controller.signal.aborted) setFailed(true);
            })
            .finally(() => {
                if (!controller.signal.aborted) setLoading(false);
            });
        return () => {
            controller.abort();
        };
    }, [connected, userId, revision, revalidation]);
    const value = useMemo(
        () => ({
            connected,
            userId,
            calendars,
            selection,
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
            userId,
            calendars,
            selection,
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

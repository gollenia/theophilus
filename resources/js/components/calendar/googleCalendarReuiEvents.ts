import type { CalendarEvent } from '../reui/event-calendar/event-calendar-types';
import { localCalendarDate } from './calendarDate.ts';
import type { GoogleEvent } from './googleCalendarEvents';

export function toReuiCalendarEvent(
    event: GoogleEvent,
    id: string,
    color: string | null,
    fallbackTitle = '',
): CalendarEvent | null {
    const allDay = Boolean(event.start?.date && event.end?.date);
    const start = allDay ? localCalendarDate(event.start?.date ?? '') : new Date(event.start?.dateTime ?? '');
    const end = allDay ? localCalendarDate(event.end?.date ?? '') : new Date(event.end?.dateTime ?? '');
    if (!start || !end || Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end <= start) return null;
    return {
        id,
        title: event.summary || fallbackTitle,
        start,
        end,
        allDay,
        color: color && /^#[0-9a-f]{6}$/i.test(color) ? color : undefined,
        readOnly: true,
    };
}

import type { CalendarEvent } from '@schedule-x/calendar';
import 'temporal-polyfill/global';

export type GoogleEvent = {
    id: string;
    summary?: string;
    location?: string;
    description?: string;
    start?: { date?: string; dateTime?: string };
    end?: { date?: string; dateTime?: string };
};

export function toCalendarEvent(
    event: GoogleEvent,
    timezone = Intl.DateTimeFormat().resolvedOptions().timeZone,
): CalendarEvent | null {
    try {
        if (event.start?.date && event.end?.date) {
            return {
                id: event.id,
                title: event.summary || 'Termin',
                start: Temporal.PlainDate.from(event.start.date),
                end: Temporal.PlainDate.from(event.end.date).subtract({ days: 1 }),
            };
        }
        if (event.start?.dateTime && event.end?.dateTime) {
            return {
                id: event.id,
                title: event.summary || 'Termin',
                start: Temporal.Instant.from(event.start.dateTime).toZonedDateTimeISO(timezone),
                end: Temporal.Instant.from(event.end.dateTime).toZonedDateTimeISO(timezone),
            };
        }
    } catch {
        return null;
    }
    return null;
}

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

export function googleCalendarColors(
    color: string | null,
): { main: string; container: string; onContainer: string } | null {
    if (!color || !/^#[0-9a-f]{6}$/i.test(color)) return null;
    const channels = [1, 3, 5].map((index) => {
        const value = Number.parseInt(color.slice(index, index + 2), 16) / 255;
        return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
    });
    const luminance = 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
    return { main: color, container: color, onContainer: luminance > 0.179 ? '#000000' : '#ffffff' };
}

export function initialEventRange(start: string | undefined): { start: string; end: string } {
    if (!start) return { start: '', end: '' };
    try {
        const dateTime = Temporal.PlainDateTime.from(start);
        return {
            start: dateTime.toString({ smallestUnit: 'minute' }),
            end: dateTime.add({ hours: 1 }).toString({ smallestUnit: 'minute' }),
        };
    } catch {
        return { start: '', end: '' };
    }
}

export function calendarEventKey(calendarId: string, eventId: string): string {
    return JSON.stringify([calendarId, eventId]);
}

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

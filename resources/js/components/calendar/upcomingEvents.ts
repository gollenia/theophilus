import type { GoogleCalendarInfo } from './GoogleCalendarContext';
import type { GoogleEvent } from './googleCalendarEvents';

export type UpcomingEvent = { event: GoogleEvent; calendar: GoogleCalendarInfo };

export function eventStart(event: GoogleEvent): Date | null {
    const date = event.start?.date;
    if (date && /^\d{4}-\d{2}-\d{2}$/.test(date)) {
        const [year, month, day] = date.split('-').map(Number);
        const result = new Date(year, month - 1, day);
        return result.getFullYear() === year && result.getMonth() === month - 1 && result.getDate() === day
            ? result
            : null;
    }
    if (!event.start?.dateTime) return null;
    const result = new Date(event.start.dateTime);
    return Number.isNaN(result.getTime()) ? null : result;
}

export function nextEvents(events: UpcomingEvent[]): UpcomingEvent[] {
    return events
        .filter(({ event }) => eventStart(event) !== null)
        .sort((a, b) => (eventStart(a.event)?.getTime() ?? 0) - (eventStart(b.event)?.getTime() ?? 0))
        .slice(0, 5);
}

export function eventDate(event: GoogleEvent): string {
    const start = eventStart(event);
    if (!start) return '';
    return `${start.getFullYear()}-${String(start.getMonth() + 1).padStart(2, '0')}-${String(start.getDate()).padStart(2, '0')}`;
}

export function formatEventStart(event: GoogleEvent, now = new Date(), region = 'de-DE'): string {
    const start = eventStart(event);
    if (!start) return '';
    const localDay = (date: Date) => Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
    const daysAway = Math.round((localDay(start) - localDay(now)) / 86400000);
    if (daysAway < 0 || daysAway > 7) {
        return new Intl.DateTimeFormat(region, { day: '2-digit', month: '2-digit' }).format(start);
    }
    const weekday = daysAway === 0 ? '' : new Intl.DateTimeFormat(region, { weekday: 'short' }).format(start);
    const time = event.start?.date
        ? ''
        : new Intl.DateTimeFormat(region, { hour: 'numeric', minute: '2-digit' }).format(start);
    return [weekday, time].filter(Boolean).join(' ');
}

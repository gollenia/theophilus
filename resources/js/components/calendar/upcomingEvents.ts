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

export function formatEventStart(event: GoogleEvent): string {
    const start = eventStart(event);
    if (!start) return '';
    const date = new Intl.DateTimeFormat('de-DE', { weekday: 'short', day: 'numeric', month: 'short' }).format(start);
    if (event.start?.date) return `${date} · Ganztägig`;
    return `${date} · ${new Intl.DateTimeFormat('de-DE', { hour: '2-digit', minute: '2-digit' }).format(start)}`;
}

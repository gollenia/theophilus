import { localCalendarDate } from '../calendar/calendarDate.ts';

export function formatCountdownDate(target: Date, dateOnly: boolean, allDayDate?: string | null): string {
    const displayDate = allDayDate ? (localCalendarDate(allDayDate) ?? target) : target;
    return new Intl.DateTimeFormat('de-DE', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        ...(dateOnly ? {} : { hour: '2-digit', minute: '2-digit' }),
    }).format(displayDate);
}

export function countdownParts(
    target: number,
    now: number,
): { days: number; hours: number; minutes: number; seconds: number } | null {
    const remaining = Math.ceil((target - now) / 1000);
    if (!Number.isFinite(remaining) || remaining <= 0) return null;
    return {
        days: Math.floor(remaining / 86400),
        hours: Math.floor((remaining % 86400) / 3600),
        minutes: Math.floor((remaining % 3600) / 60),
        seconds: remaining % 60,
    };
}

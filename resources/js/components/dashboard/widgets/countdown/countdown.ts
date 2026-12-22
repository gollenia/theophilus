import { localCalendarDate } from '../../../calendar/calendarDate.ts';
import type { CollectionEntry } from '../../../views/table/types.ts';

export function nextCountdownEntry(
    entries: CollectionEntry[],
    propertyId: number,
    now: number,
): CollectionEntry | undefined {
    const today = new Date(now);
    today.setHours(0, 0, 0, 0);
    let next: CollectionEntry | undefined;
    let nextTime = Number.POSITIVE_INFINITY;

    for (const entry of entries) {
        const value = entry.property_values.find((item) => item.property_id === propertyId)?.value_date;
        const date = value ? localCalendarDate(value.slice(0, 10)) : null;
        const time = date?.getTime();
        if (time !== undefined && time >= today.getTime() && time < nextTime) {
            next = entry;
            nextTime = time;
        }
    }
    return next;
}

export function formatCountdownDate(
    target: Date,
    dateOnly: boolean,
    allDayDate?: string | null,
    region = 'de-DE',
): string {
    const displayDate = allDayDate ? (localCalendarDate(allDayDate) ?? target) : target;
    return new Intl.DateTimeFormat(region, {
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

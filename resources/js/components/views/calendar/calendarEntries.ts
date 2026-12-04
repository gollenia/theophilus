import type { CalendarEvent } from '@schedule-x/calendar';
import 'temporal-polyfill/global';
import type { CollectionEntry } from '../table/types';

export function getCalendarEntries(
    entries: CollectionEntry[],
    propertyId: number | undefined,
): {
    events: CalendarEvent[];
    missing: CollectionEntry[];
} {
    const events: CalendarEvent[] = [];
    const missing: CollectionEntry[] = [];
    if (propertyId === undefined) return { events, missing };
    for (const entry of entries) {
        const value = entry.property_values.find((item) => item.property_id === propertyId)?.value_date;
        if (value) {
            try {
                const date = Temporal.PlainDate.from(value.slice(0, 10));
                events.push({ id: entry.id, title: entry.title || 'Unbenannt', start: date, end: date });
                continue;
            } catch {
                // Invalid dates stay accessible in the list below the calendar.
            }
        }
        missing.push(entry);
    }
    return { events, missing };
}

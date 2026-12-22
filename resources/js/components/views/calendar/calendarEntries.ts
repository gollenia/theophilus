import de from '../../../locales/de/collections.json' with { type: 'json' };
import { localCalendarDate } from '../../calendar/calendarDate.ts';
import type { CalendarEvent } from '../../reui/event-calendar/event-calendar-types';
import type { CollectionEntry } from '../table/types';

export function getCalendarEntries(
    entries: CollectionEntry[],
    propertyId: number | undefined,
    unnamed = de.unnamed,
): {
    events: CalendarEvent[];
    missing: CollectionEntry[];
} {
    const events: CalendarEvent[] = [];
    const missing: CollectionEntry[] = [];
    if (propertyId === undefined) return { events, missing };
    for (const entry of entries) {
        const value = entry.property_values.find((item) => item.property_id === propertyId)?.value_date;
        const start = value ? localCalendarDate(value.slice(0, 10)) : null;
        if (start) {
            const end = new Date(start);
            end.setDate(end.getDate() + 1);
            events.push({
                id: String(entry.id),
                title: entry.title || unnamed,
                start,
                end,
                allDay: true,
                readOnly: true,
            });
        } else {
            missing.push(entry);
        }
    }
    return { events, missing };
}

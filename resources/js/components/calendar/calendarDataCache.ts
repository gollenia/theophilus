import { createCalendarCache } from './calendarCache';
import type { GoogleCalendarInfo } from './GoogleCalendarContext';
import type { UpcomingEvent } from './upcomingEvents';

const cacheDuration = 5 * 60 * 1000;
export const calendarListCache = createCalendarCache<GoogleCalendarInfo[]>(cacheDuration);
export const upcomingEventsCache = createCalendarCache<{ data: UpcomingEvent[]; partial: boolean }>(cacheDuration);

export function clearCalendarData(): void {
    calendarListCache.clear();
    upcomingEventsCache.clear();
}

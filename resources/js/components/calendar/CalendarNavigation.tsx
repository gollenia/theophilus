import {
    EventCalendarDatePicker,
    EventCalendarNav,
    EventCalendarNavNext,
    EventCalendarNavPrev,
    EventCalendarNavToday,
    EventCalendarTitle,
    EventCalendarViewSwitcher,
} from '@/components/reui/event-calendar/event-calendar-nav';
import { TooltipProvider } from '@/components/ui/tooltip';

export function CalendarNavigation() {
    return (
        <EventCalendarNav>
            <TooltipProvider>
                <EventCalendarNavToday />
                <EventCalendarViewSwitcher />
                <EventCalendarNavPrev />
                <EventCalendarNavNext />
                <EventCalendarDatePicker />
                <EventCalendarTitle className="ms-3" />
            </TooltipProvider>
        </EventCalendarNav>
    );
}

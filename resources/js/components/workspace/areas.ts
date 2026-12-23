import { CalendarDays, Inbox, Lightbulb, ListChecks, Tags } from 'lucide-react';

export const areas = [
    { code: 'inbox', icon: Inbox },
    { code: 'calendar', icon: CalendarDays },
    { code: 'tasks', icon: ListChecks },
    { code: 'ideas', icon: Lightbulb },
    { code: 'tags', icon: Tags },
] as const;

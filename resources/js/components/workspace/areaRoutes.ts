import { index as calendarIndex } from '@/routes/google-calendar';
import { page as ideasPage } from '@/routes/ideas';
import { index as inboxIndex } from '@/routes/inbox';
import { index as tagsIndex } from '@/routes/tags';
import { page as tasksPage } from '@/routes/tasks';

export const areaRoutes = {
    inbox: inboxIndex,
    calendar: calendarIndex,
    tasks: tasksPage,
    ideas: ideasPage,
    tags: tagsIndex,
} as const;

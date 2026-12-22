import type { TFunction } from 'i18next';
import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import type { Widget } from '../dashboardTypes';
import { articlePreview } from './article/preview';
import { biblePreview } from './bible/preview';
import { bookmarksPreview } from './bookmarks/preview';
import { chartPreview } from './chart/preview';
import { clockPreview } from './clock/preview';
import { collectionTablePreview } from './collection_table/preview';
import { countdownPreview } from './countdown/preview';
import { dividerPreview } from './divider/preview';
import { greetingHeadingPreview } from './greeting_heading/preview';
import { headingPreview } from './heading/preview';
import { hexConverterPreview } from './hex_converter/preview';
import { mapPreview } from './map/preview';
import { metricPreview } from './metric/preview';
import { miniCalendarPreview } from './mini_calendar/preview';
import { newestPreview } from './newest/preview';
import { recentPreview } from './recent/preview';
import { spacerPreview } from './spacer/preview';
import { taskKanbanPreview, tasksPreview } from './tasks/preview';
import { textPreview } from './text/preview';
import { weatherPreview } from './weather/preview';
import { workspacesPreview } from './workspaces/preview';

export function widgetCatalog(
    t: TFunction<'planning'>,
    collections: TFunction<'collections'>,
    dashboard: TFunction<'dashboard'>,
) {
    return {
        workspaces: workspacesPreview(dashboard),
        text: textPreview(dashboard),
        article: articlePreview(dashboard),
        bible: biblePreview(dashboard),
        weather: weatherPreview(dashboard),
        mini_calendar: miniCalendarPreview(t),
        tasks: tasksPreview(t),
        task_kanban: taskKanbanPreview(t),
        clock: clockPreview(dashboard),
        bookmarks: bookmarksPreview(dashboard),
        recent: recentPreview(dashboard),
        newest: newestPreview(dashboard),
        countdown: countdownPreview(dashboard),
        collection_table: collectionTablePreview(collections),
        metric: metricPreview(dashboard),
        map: mapPreview(dashboard),
        chart: chartPreview(dashboard),
        hex_converter: hexConverterPreview(dashboard),
        heading: headingPreview(dashboard),
        greeting_heading: greetingHeadingPreview(dashboard),
        divider: dividerPreview(dashboard),
        spacer: spacerPreview(dashboard),
    } satisfies Record<Widget['type'], { label: string; icon: LucideIcon; description: string; preview: ReactNode }>;
}

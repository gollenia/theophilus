import { BookOpen, CalendarDays, Clock3, CloudSun, Columns3, ListChecks, Map as MapIcon, Sigma } from 'lucide-react';
import type { Widget } from './dashboardTypes';
import type { WidgetHeaderOptions } from './WorkspaceWidgetHeader';
import { articleWidgetHeader } from './widgets/article/ArticleWidget';
import { bookmarksWidgetHeader } from './widgets/bookmarks/BookmarksWidget';
import { chartWidgetHeader } from './widgets/chart/ChartWidget';
import { collectionTableWidgetHeader } from './widgets/collection_table/CollectionTableWidget';
import { countdownWidgetHeader } from './widgets/countdown/CountdownWidget';
import { hexConverterWidgetHeader } from './widgets/hex_converter/HexConverterWidget';
import { newestPagesWidgetHeader } from './widgets/newest/NewestPagesWidget';
import { recentPagesWidgetHeader } from './widgets/recent/RecentPagesWidget';
import { textWidgetHeader } from './widgets/text/TextWidget';

export const workspaceWidgetHeaders: Record<Widget['type'], WidgetHeaderOptions> = {
    spacer: { defaultTitle: 'Abstandshalter', visible: false },
    divider: { defaultTitle: 'Trennlinie', visible: false },
    heading: { defaultTitle: 'Überschrift', visible: false },
    greeting_heading: { defaultTitle: 'Begrüßung', visible: false },
    hex_converter: hexConverterWidgetHeader,
    countdown: countdownWidgetHeader,
    bible: { defaultTitle: 'Bibelstelle', icon: BookOpen },
    weather: { defaultTitle: 'Wetter', icon: CloudSun },
    mini_calendar: { defaultTitle: 'Minikalender', icon: CalendarDays },
    task_kanban: { defaultTitle: 'Aufgaben-Kanban', icon: Columns3 },
    tasks: { defaultTitle: 'Meine Aufgaben', icon: ListChecks },
    clock: { defaultTitle: 'Uhr', icon: Clock3 },
    metric: { defaultTitle: 'Kennzahl', icon: Sigma, getTitle: (name) => name ?? 'Kennzahl' },
    bookmarks: bookmarksWidgetHeader,
    article: articleWidgetHeader,
    map: { defaultTitle: 'Landkarte', icon: MapIcon, getTitle: (name) => name ?? 'Landkarte' },
    chart: chartWidgetHeader,
    collection_table: collectionTableWidgetHeader,
    newest: newestPagesWidgetHeader,
    recent: recentPagesWidgetHeader,
    text: textWidgetHeader,
    workspaces: { defaultTitle: 'Workspaces' },
};

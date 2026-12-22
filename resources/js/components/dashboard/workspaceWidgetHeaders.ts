import i18n from 'i18next';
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
    spacer: {
        get defaultTitle() {
            return i18n.t('dashboard:spacer');
        },
        visible: false,
    },
    divider: {
        get defaultTitle() {
            return i18n.t('dashboard:divider');
        },
        visible: false,
    },
    heading: {
        get defaultTitle() {
            return i18n.t('dashboard:heading');
        },
        visible: false,
    },
    greeting_heading: {
        get defaultTitle() {
            return i18n.t('dashboard:greeting');
        },
        visible: false,
    },
    hex_converter: hexConverterWidgetHeader,
    countdown: countdownWidgetHeader,
    bible: {
        get defaultTitle() {
            return i18n.t('dashboard:bible');
        },
        icon: BookOpen,
    },
    weather: {
        get defaultTitle() {
            return i18n.t('dashboard:weather');
        },
        icon: CloudSun,
    },
    mini_calendar: {
        get defaultTitle() {
            return i18n.t('planning:miniCalendar');
        },
        icon: CalendarDays,
    },
    task_kanban: {
        get defaultTitle() {
            return i18n.t('planning:taskBoard');
        },
        icon: Columns3,
    },
    tasks: {
        get defaultTitle() {
            return i18n.t('planning:myTasks');
        },
        icon: ListChecks,
    },
    clock: {
        get defaultTitle() {
            return i18n.t('dashboard:clock');
        },
        icon: Clock3,
    },
    metric: {
        get defaultTitle() {
            return i18n.t('dashboard:metric');
        },
        icon: Sigma,
        getTitle: (name) => name ?? i18n.t('dashboard:metric'),
    },
    bookmarks: bookmarksWidgetHeader,
    article: articleWidgetHeader,
    map: {
        get defaultTitle() {
            return i18n.t('dashboard:map');
        },
        icon: MapIcon,
        getTitle: (name) => name ?? i18n.t('dashboard:map'),
    },
    chart: chartWidgetHeader,
    collection_table: collectionTableWidgetHeader,
    newest: newestPagesWidgetHeader,
    recent: recentPagesWidgetHeader,
    text: textWidgetHeader,
    workspaces: {
        get defaultTitle() {
            return i18n.t('dashboard:workspaces');
        },
    },
};

import { articleWidgetHeader } from './ArticleWidget';
import { chartWidgetHeader } from './ChartWidget';
import { collectionTableWidgetHeader } from './CollectionTableWidget';
import type { Widget } from './dashboardTypes';
import { newestPagesWidgetHeader } from './NewestPagesWidget';
import { recentPagesWidgetHeader } from './RecentPagesWidget';
import { textWidgetHeader } from './TextWidget';
import type { WidgetHeaderOptions } from './WorkspaceWidgetHeader';

export const workspaceWidgetHeaders: Record<Widget['type'], WidgetHeaderOptions> = {
    spacer: { defaultTitle: 'Abstandshalter', visible: false },
    divider: { defaultTitle: 'Trennlinie', visible: false },
    heading: { defaultTitle: 'Überschrift', visible: false },
    article: articleWidgetHeader,
    chart: chartWidgetHeader,
    collection_table: collectionTableWidgetHeader,
    newest: newestPagesWidgetHeader,
    recent: recentPagesWidgetHeader,
    text: textWidgetHeader,
};

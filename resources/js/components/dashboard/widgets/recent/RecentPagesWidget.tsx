import { Clock3 } from 'lucide-react';
import type { WorkspaceSummary } from '@/components/workspace/WorkspaceShell';
import { PageList } from '../../DashboardPageList';
import type { Article } from '../../dashboardTypes';

export function RecentPagesWidget({
    articles,
    workspace,
    borderless,
}: {
    articles: Article[];
    workspace?: WorkspaceSummary;
    borderless?: boolean;
}) {
    return <PageList articles={articles} workspace={workspace} type="recent" borderless={borderless} />;
}

export const recentPagesWidgetHeader = { defaultTitle: 'Zuletzt verwendete Seiten', icon: Clock3 };

import { FilePlus2 } from 'lucide-react';
import type { WorkspaceSummary } from '@/components/workspace/WorkspaceShell';
import { PageList } from './DashboardPageList';
import type { Article } from './dashboardTypes';

export function NewestPagesWidget({ articles, workspace }: { articles: Article[]; workspace: WorkspaceSummary }) {
    return <PageList articles={articles} workspace={workspace} type="newest" />;
}

export const newestPagesWidgetHeader = { defaultTitle: 'Neueste Seiten', icon: FilePlus2 };

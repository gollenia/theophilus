import i18n from 'i18next';
import { FilePlus2 } from 'lucide-react';
import type { WorkspaceSummary } from '@/components/workspace/WorkspaceShell';
import { PageList } from '../../DashboardPageList';
import type { Article } from '../../dashboardTypes';

export function NewestPagesWidget({
    articles,
    workspace,
    borderless,
}: {
    articles: Article[];
    workspace?: WorkspaceSummary;
    borderless?: boolean;
}) {
    return <PageList articles={articles} workspace={workspace} type="newest" borderless={borderless} />;
}

export const newestPagesWidgetHeader = {
    get defaultTitle() {
        return i18n.t('dashboard:newest');
    },
    icon: FilePlus2,
};

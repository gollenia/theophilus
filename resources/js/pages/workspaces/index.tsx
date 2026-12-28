import { Head, usePoll } from '@inertiajs/react';
import { Plus } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Dashboard } from '@/components/dashboard/Dashboard';
import type { Article, Widget } from '@/components/dashboard/dashboardTypes';
import { useDashboardWidth } from '@/components/dashboard/useDashboardWidth';
import { WorkspaceCards } from '@/components/dashboard/widgets/workspaces/WorkspaceCards';
import { Button } from '@/components/ui/button';
import type { CollectionEntry, CollectionProperty } from '@/components/views/table/types';
import { CreateWorkspaceDialog } from '@/components/workspace/WorkspaceDialogs';
import type { WorkspaceSummary } from '@/components/workspace/WorkspaceShell';
import { backgroundRefresh } from '@/lib/background-refresh';
import { update as updateDashboard } from '@/routes/dashboard';
import { update as updateLayout } from '@/routes/dashboard/layout';

export default function WorkspacesIndex({
    workspaces,
    dashboard,
    dashboardVersion,
    dashboardArticles,
    dashboardRecentArticles,
    newestArticles,
    dashboardCollections,
    dashboardTables,
    dashboardFullWidth,
}: {
    workspaces: WorkspaceSummary[];
    dashboard: Widget[];
    dashboardVersion: string;
    dashboardArticles: Article[];
    dashboardRecentArticles: Article[];
    newestArticles: Article[];
    dashboardCollections: { id: number; name: string; workspace: WorkspaceSummary; properties: CollectionProperty[] }[];
    dashboardTables: Record<string, { properties: CollectionProperty[]; entries: CollectionEntry[] }>;
    dashboardFullWidth: boolean;
}) {
    const { t } = useTranslation(['workspace', 'navigation']);
    usePoll(30000, { ...backgroundRefresh(), only: ['inboxUnreadCount'] });
    const layout = useDashboardWidth(dashboardFullWidth, updateLayout.url());
    const [creatingWorkspace, setCreatingWorkspace] = useState(false);
    return (
        <>
            <Head title={t('dashboard.title')} />
            <Dashboard
                title={t('dashboard.overview')}
                fullWidth={layout.fullWidth}
                workspaces={workspaces}
                layoutDisabled={layout.saving}
                layoutError={layout.error}
                onWidthChange={(value) => void layout.changeWidth(value)}
                articles={[]}
                dashboard={dashboard}
                dashboardVersion={dashboardVersion}
                dashboardArticles={dashboardArticles}
                recentArticles={dashboardRecentArticles}
                newestArticles={newestArticles}
                dashboardCollections={dashboardCollections}
                dashboardTables={dashboardTables}
                saveUrl={updateDashboard.url()}
                workspaceWidget={<WorkspaceCards workspaces={workspaces} />}
                workspaceWidgetAction={
                    <Button type="button" size="sm" variant="ghost" onClick={() => setCreatingWorkspace(true)}>
                        <Plus /> {t('navigation:actions.workspace')}
                    </Button>
                }
            />
            <CreateWorkspaceDialog open={creatingWorkspace} onOpenChange={setCreatingWorkspace} />
        </>
    );
}

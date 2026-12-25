import { Head } from '@inertiajs/react';
import { Dashboard } from '@/components/dashboard/Dashboard';
import type { Article, Widget } from '@/components/dashboard/dashboardTypes';
import { useDashboardWidth } from '@/components/dashboard/useDashboardWidth';
import type { CollectionEntry, CollectionProperty } from '@/components/views/table/types';
import type { ArticleTreeItem, WorkspaceSummary } from '@/components/workspace/WorkspaceShell';
import { update as updateDashboard } from '@/routes/workspaces/dashboard';
import { update as updateLayout } from '@/routes/workspaces/dashboard/layout';

export default function WorkspaceShow(props: {
    workspace: WorkspaceSummary;
    workspaces: WorkspaceSummary[];
    articles: ArticleTreeItem[];
    dashboard: Widget[];
    dashboardVersion: string;
    dashboardArticles: Article[];
    recentArticles: Article[];
    newestArticles: Article[];
    dashboardCollections: { id: number; name: string; properties: CollectionProperty[] }[];
    dashboardTables: Record<string, { properties: CollectionProperty[]; entries: CollectionEntry[] }>;
    dashboardFullWidth: boolean;
}) {
    const layout = useDashboardWidth(props.dashboardFullWidth, updateLayout.url(props.workspace));
    const canEdit = props.workspace.role === 'owner' || props.workspace.role === 'editor';
    return (
        <>
            <Head title={props.workspace.name} />
            <Dashboard
                {...props}
                fullWidth={layout.fullWidth}
                workspaces={props.workspaces}
                layoutDisabled={!canEdit || layout.saving}
                layoutError={layout.error}
                onWidthChange={(value) => void layout.changeWidth(value)}
                title={props.workspace.name}
                saveUrl={updateDashboard.url(props.workspace)}
            />
        </>
    );
}

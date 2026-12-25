import { type ComponentProps, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Dashboard } from '@/components/dashboard/Dashboard';
import { useDashboardWidth } from '@/components/dashboard/useDashboardWidth';
import { Button } from '@/components/ui/button';
import type { WorkspaceSummary } from '@/components/workspace/WorkspaceShell';
import { layout, show, update } from '@/routes/collections/dashboard';

type DashboardProps = ComponentProps<typeof Dashboard>;
type Props = Pick<DashboardProps, 'articles' | 'workspaces'> & {
    workspace: WorkspaceSummary;
    collection: { id: number };
    inspector: HTMLElement | null;
    toolbar: HTMLElement | null;
    openInspector: () => void;
};
type Data = Pick<
    DashboardProps,
    'dashboard' | 'dashboardArticles' | 'recentArticles' | 'newestArticles' | 'dashboardTables' | 'dashboardCollections'
> & {
    dashboardFullWidth: boolean;
    dashboardVersion: string;
};

export default function CollectionDashboardView({ workspace, collection, workspaces, articles, ...targets }: Props) {
    const { t } = useTranslation('collections');
    const context = { workspace, collection };
    const dataUrl = show.url(context);
    const [data, setData] = useState<Data | null>(null);
    const [failed, setFailed] = useState(false);
    const [attempt, setAttempt] = useState(0);
    const width = useDashboardWidth(data?.dashboardFullWidth ?? true, layout.url(context));
    const collectionId = collection.id;
    useEffect(() => {
        const controller = new AbortController();
        fetch(dataUrl, {
            signal: controller.signal,
            headers: { Accept: 'application/json' },
            cache: attempt ? 'reload' : 'no-store',
        })
            .then(async (response) => {
                if (!response.ok) throw new Error();
                const result: Data = await response.json();
                // The shared widget picker defaults to the first compatible collection.
                result.dashboardCollections.sort(
                    (a, b) => Number(b.id === collectionId) - Number(a.id === collectionId),
                );
                if (!controller.signal.aborted) setData(result);
            })
            .catch(() => {
                if (!controller.signal.aborted) setFailed(true);
            });
        return () => controller.abort();
    }, [dataUrl, collectionId, attempt]);

    if (failed)
        return (
            <div role="alert" className="flex flex-wrap items-center gap-2 text-sm">
                {t('dashboardLoadFailed')}
                <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                        setFailed(false);
                        setAttempt((value) => value + 1);
                    }}
                >
                    {t('retryDashboard')}
                </Button>
            </div>
        );
    if (!data) return <p role="status">{t('loadingDashboard')}</p>;

    return (
        <Dashboard
            {...data}
            articles={articles}
            workspace={workspace}
            workspaces={workspaces}
            embedded={{ ...targets, collectionId, dataUrl }}
            saveUrl={update.url(context)}
            fullWidth={width.fullWidth}
            layoutDisabled={width.saving || (workspace.role !== 'owner' && workspace.role !== 'editor')}
            layoutError={width.error}
            onWidthChange={(value) => void width.changeWidth(value)}
        />
    );
}

import { Link } from '@inertiajs/react';
import { ArrowRight, SquareArrowUpRightExit } from 'lucide-react';
import type { ReactNode } from 'react';
import { lazy, Suspense } from 'react';
import { useTranslation } from 'react-i18next';
import { buttonVariants } from '@/components/ui/button';
import type { CollectionEntry, CollectionProperty } from '@/components/views/table/types';
import type { ArticleTreeItem, WorkspaceSummary } from '@/components/workspace/WorkspaceShell';
import { show as showCollection } from '@/routes/collections';
import { page as tasksPage } from '@/routes/tasks';
import type { Article, Widget } from './dashboardTypes';
import { WorkspaceWidgetHeader } from './WorkspaceWidgetHeader';
import { ArticleWidget } from './widgets/article/ArticleWidget';
import { BibleWidget } from './widgets/bible/BibleWidget';
import { BookmarksWidget } from './widgets/bookmarks/BookmarksWidget';
import { ChartWidget } from './widgets/chart/ChartWidget';
import { ClockWidget } from './widgets/clock/ClockWidget';
import { CollectionTableWidget } from './widgets/collection_table/CollectionTableWidget';
import { CountdownWidget } from './widgets/countdown/CountdownWidget';
import { HexConverterWidget } from './widgets/hex_converter/HexConverterWidget';
import { MetricWidget } from './widgets/metric/MetricWidget';
import { MiniCalendarWidget } from './widgets/mini_calendar/MiniCalendarWidget';
import { NewestPagesWidget } from './widgets/newest/NewestPagesWidget';
import { RecentPagesWidget } from './widgets/recent/RecentPagesWidget';
import { TasksWidget } from './widgets/tasks/TasksWidget';
import { TextWidget } from './widgets/text/TextWidget';
import { WeatherWidget } from './widgets/weather/WeatherWidget';
import { workspaceWidgetHeaders } from './workspaceWidgetHeaders';

const MapWidget = lazy(() => import('./widgets/map/MapWidget'));

export type DashboardCollection = {
    id: number;
    name: string;
    properties: CollectionProperty[];
    workspace?: WorkspaceSummary;
};
export type DashboardTable = { properties: CollectionProperty[]; entries: CollectionEntry[] };

export function DashboardWidgetContent({
    widget,
    editing,
    workspace,
    articles,
    dashboardArticles,
    recentArticles,
    newestArticles,
    dashboardCollections,
    dashboardTables,
    change,
    onRemove,
    workspaceWidget,
    workspaceWidgetAction,
}: {
    widget: Widget;
    editing: boolean;
    workspace?: WorkspaceSummary;
    articles: ArticleTreeItem[];
    dashboardArticles: Article[];
    recentArticles: Article[];
    newestArticles: Article[];
    dashboardCollections: DashboardCollection[];
    dashboardTables: Record<string, DashboardTable>;
    change: (id: string, updates: Partial<Widget>) => void;
    onRemove: () => void;
    workspaceWidget?: ReactNode;
    workspaceWidgetAction?: ReactNode;
}) {
    const { t: tDash } = useTranslation('dashboard');

    const { t: tPlan } = useTranslation('planning');
    const collection = dashboardCollections.find((item) => item.id === widget.collection_id);
    const collectionWorkspace = workspace ?? collection?.workspace;
    const collectionUrl =
        (widget.type === 'collection_table' || widget.type === 'map' || widget.type === 'metric') &&
        collectionWorkspace &&
        widget.collection_id &&
        collection
            ? showCollection.url({ workspace: collectionWorkspace, collection: widget.collection_id })
            : undefined;
    const workspaceAction = widget.type === 'workspaces' ? workspaceWidgetAction : undefined;
    const isTasksWidget = widget.type === 'tasks' || widget.type === 'task_kanban';
    const actions = (workspaceAction || collectionUrl || isTasksWidget) && (
        <>
            {workspaceAction}
            {isTasksWidget && (
                <Link href={tasksPage()} className={buttonVariants({ variant: 'ghost', size: 'sm' })}>
                    {tPlan('allTasks')} <ArrowRight aria-hidden="true" />
                </Link>
            )}
            {collectionUrl && (
                <Link
                    href={collectionUrl}
                    aria-label={tDash('openCollection')}
                    title={tDash('openCollection')}
                    className="rounded-md p-1 text-muted-foreground hover:bg-accent hover:text-foreground"
                >
                    <SquareArrowUpRightExit className="size-4" />
                </Link>
            )}
        </>
    );
    return (
        <>
            <WorkspaceWidgetHeader
                widget={widget}
                editing={editing}
                options={workspaceWidgetHeaders[widget.type]}
                title={
                    widget.type === 'bible' && widget.bible?.mode === 'daily'
                        ? tDash('daily')
                        : workspaceWidgetHeaders[widget.type].getTitle?.(
                              dashboardCollections.find((collection) => collection.id === widget.collection_id)?.name,
                          )
                }
                onRemove={onRemove}
                action={widget.show_border === false ? actions : undefined}
            />
            {widget.type === 'article' ? (
                <ArticleWidget
                    widget={widget}
                    articles={dashboardArticles}
                    navigation={articles}
                    workspace={workspace}
                    editing={false}
                    change={change}
                />
            ) : (
                <div
                    className={`flex min-h-0 flex-1 flex-col overflow-y-auto ${widget.show_border === false || isTasksWidget || widget.type === 'newest' || widget.type === 'recent' || widget.type === 'map' || widget.type === 'collection_table' ? '' : 'p-4'}`}
                >
                    {widget.type === 'bookmarks' ? (
                        <BookmarksWidget bookmarks={widget.bookmarks ?? []} />
                    ) : widget.type === 'weather' ? (
                        <WeatherWidget settings={widget.weather} />
                    ) : widget.type === 'mini_calendar' ? (
                        <MiniCalendarWidget />
                    ) : isTasksWidget ? (
                        (widget.type === 'tasks' || workspace) && <TasksWidget board={widget.type === 'task_kanban'} />
                    ) : widget.type === 'clock' ? (
                        <ClockWidget />
                    ) : widget.type === 'bible' ? (
                        <BibleWidget settings={widget.bible} />
                    ) : widget.type === 'countdown' ? (
                        <CountdownWidget widget={widget} dashboardTables={dashboardTables} />
                    ) : widget.type === 'hex_converter' ? (
                        <HexConverterWidget />
                    ) : widget.type === 'workspaces' ? (
                        workspaceWidget
                    ) : widget.type === 'metric' ? (
                        <MetricWidget settings={widget.metric} table={dashboardTables[String(widget.collection_id)]} />
                    ) : widget.type === 'map' ? (
                        <Suspense fallback={<p className="p-4 text-sm text-muted-foreground">{tDash('loadingMap')}</p>}>
                            <MapWidget
                                workspace={collectionWorkspace}
                                settings={widget.map}
                                table={dashboardTables[String(widget.collection_id)]}
                                editing={editing}
                            />
                        </Suspense>
                    ) : widget.type === 'chart' ? (
                        <ChartWidget
                            widget={widget}
                            editing={false}
                            dashboardCollections={dashboardCollections}
                            dashboardTables={dashboardTables}
                            change={change}
                        />
                    ) : widget.type === 'collection_table' ? (
                        <CollectionTableWidget
                            widget={widget}
                            editing={false}
                            dashboardCollections={dashboardCollections}
                            dashboardTables={dashboardTables}
                            change={change}
                            workspace={collectionWorkspace}
                        />
                    ) : widget.type === 'newest' ? (
                        <NewestPagesWidget
                            articles={newestArticles}
                            workspace={workspace}
                            borderless={widget.show_border === false}
                        />
                    ) : widget.type === 'recent' ? (
                        <RecentPagesWidget
                            articles={recentArticles}
                            workspace={workspace}
                            borderless={widget.show_border === false}
                        />
                    ) : widget.type === 'text' ? (
                        <TextWidget widget={widget} editing={false} change={change} />
                    ) : (
                        <ArticleWidget
                            widget={widget}
                            articles={dashboardArticles}
                            navigation={articles}
                            workspace={workspace}
                            editing={editing}
                            change={change}
                        />
                    )}
                </div>
            )}
            {!editing && widget.show_border !== false && actions && (
                <div className="flex shrink-0 items-center justify-end gap-1 border-t border-neutral-300 bg-neutral-100 px-4 py-2 dark:border-border dark:bg-neutral-800">
                    {actions}
                </div>
            )}
        </>
    );
}

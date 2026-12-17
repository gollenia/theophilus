import { Link } from '@inertiajs/react';
import { SquareArrowUpRightExit } from 'lucide-react';
import type { ReactNode } from 'react';
import type { CollectionEntry, CollectionProperty } from '@/components/views/table/types';
import type { ArticleTreeItem, WorkspaceSummary } from '@/components/workspace/WorkspaceShell';
import { show as showCollection } from '@/routes/collections';
import { ArticleWidget } from './ArticleWidget';
import { BookmarksWidget } from './BookmarksWidget';
import { ChartWidget } from './ChartWidget';
import { CollectionTableWidget } from './CollectionTableWidget';
import { CountdownWidget } from './CountdownWidget';
import type { Article, Widget } from './dashboardTypes';
import { HexConverterWidget } from './HexConverterWidget';
import { NewestPagesWidget } from './NewestPagesWidget';
import { RecentPagesWidget } from './RecentPagesWidget';
import { TextWidget } from './TextWidget';
import { WorkspaceWidgetHeader } from './WorkspaceWidgetHeader';
import { workspaceWidgetHeaders } from './workspaceWidgetHeaders';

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
    const collection = dashboardCollections.find((item) => item.id === widget.collection_id);
    const collectionWorkspace = workspace ?? collection?.workspace;
    const collectionUrl =
        widget.type === 'collection_table' && collectionWorkspace && widget.collection_id && collection
            ? showCollection.url({ workspace: collectionWorkspace, collection: widget.collection_id })
            : undefined;
    const workspaceAction = widget.type === 'workspaces' ? workspaceWidgetAction : undefined;
    const actions = (workspaceAction || collectionUrl) && (
        <>
            {workspaceAction}
            {collectionUrl && (
                <Link
                    href={collectionUrl}
                    aria-label="Sammlung öffnen"
                    title="Sammlung öffnen"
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
                title={workspaceWidgetHeaders[widget.type].getTitle?.(
                    dashboardCollections.find((collection) => collection.id === widget.collection_id)?.name,
                )}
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
                    className={`flex min-h-0 flex-1 flex-col overflow-y-auto ${widget.show_border === false || widget.type === 'newest' || widget.type === 'recent' || widget.type === 'collection_table' ? '' : 'p-4'}`}
                >
                    {widget.type === 'bookmarks' ? (
                        <BookmarksWidget bookmarks={widget.bookmarks ?? []} />
                    ) : widget.type === 'countdown' ? (
                        <CountdownWidget widget={widget} dashboardTables={dashboardTables} />
                    ) : widget.type === 'hex_converter' ? (
                        <HexConverterWidget />
                    ) : widget.type === 'workspaces' ? (
                        workspaceWidget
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

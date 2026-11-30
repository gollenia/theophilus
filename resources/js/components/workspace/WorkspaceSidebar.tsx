import { Inbox, PanelLeftClose, PanelLeftOpen } from 'lucide-react';

import { DocumentTree } from '@/components/tree/DocumentTree';
import { Button } from '@/components/ui/button';

import { WorkspaceCreateMenu } from './WorkspaceCreateMenu';
import { WorkspaceList } from './WorkspaceList';
import { WorkspaceSearch } from './WorkspaceSearch';
import type { ArticleTreeItem, WorkspaceSummary } from './types';

interface WorkspaceSidebarProps {
    activeArticleId?: number;
    activeCollectionId?: number;
    activeWorkspace?: WorkspaceSummary;
    articles: ArticleTreeItem[];
    isCollapsed: boolean;
    onCreateArticle: () => void;
    onCreateCollection: () => void;
    onCreateChild: (article: ArticleTreeItem) => void;
    onCreateChildCollection: (article: ArticleTreeItem) => void;
    onCreateWorkspace: () => void;
    onDeleteWorkspace: () => void;
    onEditWorkspace: () => void;
    onEditWorkspaceIcon: () => void;
    onToggleCollapsed: () => void;
    workspace?: WorkspaceSummary;
    workspaces: WorkspaceSummary[];
}

export function WorkspaceSidebar({
    activeArticleId,
    activeCollectionId,
    activeWorkspace,
    articles,
    isCollapsed,
    onCreateArticle,
    onCreateCollection,
    onCreateChild,
    onCreateChildCollection,
    onCreateWorkspace,
    onDeleteWorkspace,
    onEditWorkspace,
    onEditWorkspaceIcon,
    onToggleCollapsed,
    workspace,
    workspaces,
}: WorkspaceSidebarProps) {
    return (
        <aside className={`flex shrink-0 flex-col border-r border-stone-200 bg-stone-50 p-3 transition-[width] ${isCollapsed ? 'w-14' : 'w-72'}`}>
            <div className="flex items-center justify-between gap-1">
                <Button
                    aria-label={isCollapsed ? 'Seitenleiste ausklappen' : 'Seitenleiste einklappen'}
                    onClick={onToggleCollapsed}
                    size="icon-sm"
                    title={isCollapsed ? 'Seitenleiste ausklappen' : 'Seitenleiste einklappen'}
                    variant="ghost"
                >
                    {isCollapsed ? <PanelLeftOpen aria-hidden="true" /> : <PanelLeftClose aria-hidden="true" />}
                </Button>
                {!isCollapsed && (
                    <div className="flex items-center gap-1">
                        <Button aria-label="Posteingang (demnächst verfügbar)" disabled size="icon-sm" title="Posteingang (demnächst verfügbar)" variant="ghost">
                            <Inbox aria-hidden="true" />
                        </Button>
                        <WorkspaceCreateMenu hasWorkspace={Boolean(workspace)} onCreateArticle={onCreateArticle} onCreateCollection={onCreateCollection} onCreateWorkspace={onCreateWorkspace} />
                    </div>
                )}
            </div>

            {!isCollapsed && (
                <>
                    <WorkspaceSearch workspace={workspace} />
                    <WorkspaceList
                        activeWorkspace={activeWorkspace}
                        onDelete={onDeleteWorkspace}
                        onEdit={onEditWorkspace}
                        onEditIcon={onEditWorkspaceIcon}
                        workspaces={workspaces}
                    />
                    <div className="mt-5 min-h-0 flex-1 overflow-y-auto">
                        <p className="px-2.5 text-xs font-medium text-stone-500">Dokumente</p>
                        {workspace ? (
                            <nav aria-label="Dokumente" className="mt-2">
                                <DocumentTree key={workspace.id} activeArticleId={activeArticleId} activeCollectionId={activeCollectionId} articles={articles} onCreateChild={onCreateChild} onCreateChildCollection={onCreateChildCollection} workspace={workspace} />
                            </nav>
                        ) : (
                            <p className="px-2.5 pt-2 text-sm text-stone-500">Wähle einen Workspace aus.</p>
                        )}
                    </div>
                </>
            )}
        </aside>
    );
}

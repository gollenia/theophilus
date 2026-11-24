import { lazy, Suspense, useRef, useState, type ReactNode } from 'react';

import {
    CreateRootArticleDialog,
    CreateCollectionDialog,
    CreateWorkspaceDialog,
    DeleteWorkspaceDialog,
    RenameWorkspaceDialog,
} from '@/components/workspace/WorkspaceDialogs';
import { WorkspaceSidebar } from '@/components/workspace/WorkspaceSidebar';
import { WorkspaceTopbar } from '@/components/workspace/WorkspaceTopbar';
import type { ArticleTreeItem, WorkspaceSummary } from '@/components/workspace/types';

export type { ArticleTreeItem, WorkspaceSummary } from '@/components/workspace/types';

const WorkspaceIconSelector = lazy(async () => {
    const module = await import('@/components/workspace/WorkspaceIconSelector');

    return { default: module.WorkspaceIconSelector };
});

interface WorkspaceShellProps {
    activeArticleId?: number;
    activeArticleTitle?: string;
    articles?: ArticleTreeItem[];
    children: ReactNode;
    workspace?: WorkspaceSummary;
    workspaces: WorkspaceSummary[];
}

export function WorkspaceShell({ activeArticleId, activeArticleTitle, articles = [], children, workspace, workspaces }: WorkspaceShellProps) {
    const [isCollapsed, setIsCollapsed] = useState(false);
    const [isCreateWorkspaceOpen, setIsCreateWorkspaceOpen] = useState(false);
    const [isCreateArticleOpen, setIsCreateArticleOpen] = useState(false);
    const [isCreateCollectionOpen, setIsCreateCollectionOpen] = useState(false);
    const [articleParent, setArticleParent] = useState<ArticleTreeItem>();
    const [collectionParent, setCollectionParent] = useState<ArticleTreeItem>();
    const [isEditWorkspaceOpen, setIsEditWorkspaceOpen] = useState(false);
    const [isWorkspaceIconSelectorOpen, setIsWorkspaceIconSelectorOpen] = useState(false);
    const [isDeleteWorkspaceOpen, setIsDeleteWorkspaceOpen] = useState(false);
    const [workspaceToManage, setWorkspaceToManage] = useState<WorkspaceSummary>();
    const workspaceDialogOpenedAt = useRef(0);
    const activeWorkspace = workspace ? workspaces.find((item) => item.id === workspace.id) ?? workspace : undefined;

    function openWorkspaceDialog(setOpen: (open: boolean) => void): void {
        workspaceDialogOpenedAt.current = Date.now();
        setOpen(true);
    }

    function handleWorkspaceDialogChange(open: boolean, setOpen: (open: boolean) => void): void {
        if (!open && Date.now() - workspaceDialogOpenedAt.current < 250) {
            return;
        }

        setOpen(open);
    }

    function manageWorkspace(setOpen: (open: boolean) => void): void {
        setWorkspaceToManage(activeWorkspace);
        openWorkspaceDialog(setOpen);
    }

    return (
        <div className="flex min-h-svh bg-background text-foreground">
            <WorkspaceSidebar
                activeArticleId={activeArticleId}
                activeWorkspace={activeWorkspace}
                articles={articles}
                isCollapsed={isCollapsed}
                onCreateArticle={() => {
                    setArticleParent(undefined);
                    setIsCreateArticleOpen(true);
                }}
                onCreateCollection={() => {
                    setCollectionParent(undefined);
                    setIsCreateCollectionOpen(true);
                }}
                onCreateChild={(article) => {
                    setArticleParent(article);
                    setIsCreateArticleOpen(true);
                }}
                onCreateChildCollection={(article) => {
                    setCollectionParent(article);
                    setIsCreateCollectionOpen(true);
                }}
                onCreateWorkspace={() => setIsCreateWorkspaceOpen(true)}
                onDeleteWorkspace={() => manageWorkspace(setIsDeleteWorkspaceOpen)}
                onEditWorkspace={() => manageWorkspace(setIsEditWorkspaceOpen)}
                onEditWorkspaceIcon={() => manageWorkspace(setIsWorkspaceIconSelectorOpen)}
                onToggleCollapsed={() => setIsCollapsed((collapsed) => !collapsed)}
                workspace={workspace}
                workspaces={workspaces}
            />

            <div className="min-w-0 flex-1">
                <WorkspaceTopbar articleTitle={activeArticleTitle} workspace={workspace} />
                <main>{children}</main>
            </div>

            <CreateWorkspaceDialog onOpenChange={setIsCreateWorkspaceOpen} open={isCreateWorkspaceOpen} />
            <CreateRootArticleDialog
                onOpenChange={(open) => {
                    setIsCreateArticleOpen(open);
                    if (!open) {
                        setArticleParent(undefined);
                    }
                }}
                open={isCreateArticleOpen}
                parentArticle={articleParent}
                workspace={workspace}
            />
            <CreateCollectionDialog
                onOpenChange={(open) => {
                    setIsCreateCollectionOpen(open);
                    if (!open) {
                        setCollectionParent(undefined);
                    }
                }}
                open={isCreateCollectionOpen}
                parentArticle={collectionParent}
                workspace={workspace}
            />
            {workspaceToManage && (
                <>
                    <RenameWorkspaceDialog
                        onOpenChange={(open) => handleWorkspaceDialogChange(open, setIsEditWorkspaceOpen)}
                        open={isEditWorkspaceOpen}
                        workspace={workspaceToManage}
                    />
                    <DeleteWorkspaceDialog
                        onOpenChange={(open) => handleWorkspaceDialogChange(open, setIsDeleteWorkspaceOpen)}
                        open={isDeleteWorkspaceOpen}
                        workspace={workspaceToManage}
                    />
                {isWorkspaceIconSelectorOpen && (
                    <Suspense fallback={null}>
                        <WorkspaceIconSelector
                            onOpenChange={(open) => handleWorkspaceDialogChange(open, setIsWorkspaceIconSelectorOpen)}
                            open={isWorkspaceIconSelectorOpen}
                            workspace={workspaceToManage}
                        />
                    </Suspense>
                )}
                </>
            )}
        </div>
    );
}

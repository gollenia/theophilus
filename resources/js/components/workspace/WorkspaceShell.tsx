import { router, usePage, usePoll } from '@inertiajs/react';
import { lazy, type ReactNode, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { GoogleCalendarProvider } from '@/components/calendar/GoogleCalendarContext';
import { GoogleCalendarEventDialog } from '@/components/calendar/GoogleCalendarEventDialog';
import { CollectionNavigator } from '@/components/workspace/CollectionNavigator';
import { findNavigationPath, findSiblingCreationTarget } from '@/components/workspace/navigationPath';
import { isWorkspaceShortcut } from '@/components/workspace/shortcuts';
import { TemplateChoiceDialog } from '@/components/workspace/TemplateChoiceDialog';
import type { ArticleTreeItem, WorkspaceSummary } from '@/components/workspace/types';
import {
    CreateCollectionDialog,
    CreateRootArticleDialog,
    CreateWorkspaceDialog,
    DeleteWorkspaceDialog,
    RenameWorkspaceDialog,
} from '@/components/workspace/WorkspaceDialogs';
import { WorkspaceSidebar } from '@/components/workspace/WorkspaceSidebar';
import { WorkspaceTopbar } from '@/components/workspace/WorkspaceTopbar';
import { store as storeCollectionEntry } from '@/routes/collections/entries';

export type { ArticleTreeItem, WorkspaceSummary } from '@/components/workspace/types';

const WorkspaceIconSelector = lazy(async () => {
    const module = await import('@/components/workspace/WorkspaceIconSelector');

    return { default: module.WorkspaceIconSelector };
});

interface WorkspaceShellProps {
    activeArticleId?: number;
    activeCollectionId?: number;
    activeArticleTitle?: string;
    articles?: ArticleTreeItem[];
    children: ReactNode;
    inspector?: ReactNode;
    collectionNavigation?: { id: number; name: string } | null;
    inspectorOpenRequest?: number;
    onOpenPresentation?: () => void;
    onExportPdf?: () => void;
    documentSaveIndicator?: ReactNode;
    workspace?: WorkspaceSummary;
    workspaces: WorkspaceSummary[];
}

export function WorkspaceShell({
    activeArticleId,
    activeCollectionId,
    activeArticleTitle,
    articles = [],
    children,
    inspector,
    collectionNavigation,
    inspectorOpenRequest,
    onOpenPresentation,
    onExportPdf,
    documentSaveIndicator,
    workspace,
    workspaces,
}: WorkspaceShellProps) {
    const page = usePage();
    usePoll(30000, () => ({
        only:
            page.component === 'inbox/index'
                ? ['inboxUnreadCount', 'items', 'selected', 'sharedArticles', 'sharedWorkspaces', 'ownedWorkspaces']
                : ['inboxUnreadCount', 'sharedArticles', 'sharedWorkspaces', 'ownedWorkspaces'],
    }));
    const [inspectorOpen, setInspectorOpen] = useState(false);
    const [collectionNavigationOpen, setCollectionNavigationOpen] = useState(() => {
        try {
            return window.localStorage.getItem('collection-navigation-open') === 'true';
        } catch {
            return false;
        }
    });
    function setCollectionNavigatorOpen(open: boolean) {
        setCollectionNavigationOpen(open);
        try {
            window.localStorage.setItem('collection-navigation-open', String(open));
        } catch {
            // Navigation remains usable without local storage.
        }
    }
    useEffect(() => {
        if (inspectorOpenRequest) setInspectorOpen(true);
    }, [inspectorOpenRequest]);
    const [isCollapsed, setIsCollapsed] = useState(false);
    const [isCreateWorkspaceOpen, setIsCreateWorkspaceOpen] = useState(false);
    const [isCreateArticleOpen, setIsCreateArticleOpen] = useState(false);
    const [shortcutCollection, setShortcutCollection] = useState<number | null>(null);
    const [shortcutError, setShortcutError] = useState('');
    const creatingShortcutEntry = useRef(false);
    const [isCreateCollectionOpen, setIsCreateCollectionOpen] = useState(false);
    const [articleParent, setArticleParent] = useState<ArticleTreeItem>();
    const [collectionParent, setCollectionParent] = useState<ArticleTreeItem>();
    const [isEditWorkspaceOpen, setIsEditWorkspaceOpen] = useState(false);
    const [isWorkspaceIconSelectorOpen, setIsWorkspaceIconSelectorOpen] = useState(false);
    const [isDeleteWorkspaceOpen, setIsDeleteWorkspaceOpen] = useState(false);
    const [workspaceToManage, setWorkspaceToManage] = useState<WorkspaceSummary>();
    const workspaceDialogOpenedAt = useRef(0);
    const navigationPath = activeCollectionId
        ? findNavigationPath(articles, 'collection', activeCollectionId)
        : activeArticleId
          ? findNavigationPath(articles, 'article', activeArticleId)
          : null;
    const activeWorkspace = workspace ? (workspaces.find((item) => item.id === workspace.id) ?? workspace) : undefined;

    const createShortcutCollectionEntry = useCallback(
        (templateId: number | null, collectionId: number | null) => {
            if (!workspace || collectionId === null || creatingShortcutEntry.current) return;
            setShortcutCollection(null);
            creatingShortcutEntry.current = true;
            router.post(
                storeCollectionEntry.url({ workspace, collection: collectionId }),
                { open_after_create: true, template_id: templateId },
                {
                    onError: () => setShortcutError('Das Dokument konnte nicht erstellt werden.'),
                    onFinish: () => {
                        creatingShortcutEntry.current = false;
                    },
                },
            );
        },
        [workspace],
    );

    useEffect(() => {
        function toggleInspector(event: KeyboardEvent) {
            if (!inspector || !isWorkspaceShortcut(event, 'i')) return;
            if (event.target instanceof Element && event.target.closest('[role="dialog"], [role="alertdialog"]'))
                return;
            event.preventDefault();
            setInspectorOpen((open) => !open);
        }
        window.addEventListener('keydown', toggleInspector);
        return () => window.removeEventListener('keydown', toggleInspector);
    }, [inspector]);

    useEffect(() => {
        function createSibling(event: KeyboardEvent) {
            if (
                event.defaultPrevented ||
                event.repeat ||
                event.isComposing ||
                event.shiftKey ||
                !event.altKey ||
                !(event.ctrlKey || event.metaKey) ||
                event.getModifierState('AltGraph') ||
                event.key.toLowerCase() !== 'n'
            )
                return;
            if (!workspace || (activeWorkspace?.role !== 'owner' && activeWorkspace?.role !== 'editor')) return;
            if (event.target instanceof Element && event.target.closest('[role="dialog"], [role="alertdialog"]'))
                return;
            if (creatingShortcutEntry.current || isCreateArticleOpen || shortcutCollection !== null) return;
            const target = findSiblingCreationTarget(articles, activeArticleId, activeCollectionId);
            if (!target) return;
            event.preventDefault();
            setShortcutError('');
            if (target.type === 'collection') {
                const defaultTemplate = findNavigationPath(articles, 'collection', target.id)?.at(
                    -1,
                )?.default_template_id;
                if (defaultTemplate) {
                    createShortcutCollectionEntry(defaultTemplate, target.id);
                    return;
                }
                setShortcutCollection(target.id);
                return;
            }
            setArticleParent(target.parent);
            setIsCreateArticleOpen(true);
        }
        window.addEventListener('keydown', createSibling);
        return () => window.removeEventListener('keydown', createSibling);
    }, [
        workspace,
        activeWorkspace?.role,
        activeArticleId,
        activeCollectionId,
        articles,
        isCreateArticleOpen,
        shortcutCollection,
        createShortcutCollectionEntry,
    ]);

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

    function manageWorkspace(selectedWorkspace: WorkspaceSummary, setOpen: (open: boolean) => void): void {
        setWorkspaceToManage(selectedWorkspace);
        openWorkspaceDialog(setOpen);
    }

    return (
        <GoogleCalendarProvider>
            <div className="flex min-h-svh bg-background text-foreground">
                <WorkspaceSidebar
                    activeArticleId={activeArticleId}
                    activeCollectionId={activeCollectionId}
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
                    onDeleteWorkspace={(selectedWorkspace) =>
                        manageWorkspace(selectedWorkspace, setIsDeleteWorkspaceOpen)
                    }
                    onEditWorkspace={(selectedWorkspace) => manageWorkspace(selectedWorkspace, setIsEditWorkspaceOpen)}
                    onEditWorkspaceIcon={(selectedWorkspace) =>
                        manageWorkspace(selectedWorkspace, setIsWorkspaceIconSelectorOpen)
                    }
                    onToggleCollapsed={() => setIsCollapsed((collapsed) => !collapsed)}
                    workspace={workspace}
                    workspaces={workspaces}
                />

                {workspace && collectionNavigation && activeArticleId && (
                    <CollectionNavigator
                        workspace={workspace}
                        collection={collectionNavigation}
                        activeId={activeArticleId}
                        open={collectionNavigationOpen}
                        onClose={() => setCollectionNavigatorOpen(false)}
                    />
                )}

                <div className="min-w-0 flex-1">
                    <WorkspaceTopbar
                        navigationPath={navigationPath ?? []}
                        isCollectionPage={!!activeCollectionId && !activeArticleId}
                        articleTitle={activeArticleTitle}
                        workspace={workspace}
                        onToggleInspector={inspector ? () => setInspectorOpen((open) => !open) : undefined}
                        inspectorOpen={inspectorOpen}
                        onToggleCollectionNavigation={
                            collectionNavigation
                                ? () => setCollectionNavigatorOpen(!collectionNavigationOpen)
                                : undefined
                        }
                        collectionNavigationOpen={collectionNavigationOpen}
                        onOpenPresentation={onOpenPresentation}
                        onExportPdf={onExportPdf}
                        documentSaveIndicator={documentSaveIndicator}
                    />
                    {shortcutError && (
                        <p role="alert" className="px-4 py-2 text-sm text-destructive">
                            {shortcutError}
                        </p>
                    )}
                    <main>{children}</main>
                </div>

                {inspector && inspectorOpen && (
                    <>
                        <button
                            type="button"
                            aria-label="Inspector schließen"
                            className="fixed inset-0 z-30 bg-black/30 md:hidden"
                            onClick={() => setInspectorOpen(false)}
                        />
                        <aside
                            aria-label="Inspector"
                            className="fixed inset-y-0 right-0 z-40 w-80 max-w-[90vw] overflow-y-auto border-l border-neutral-300 bg-background p-4 shadow-lg md:sticky md:top-0 md:h-svh md:shrink-0 md:shadow-none dark:border-neutral-700"
                        >
                            <div className="mb-4 flex items-center justify-between">
                                <h2 className="font-semibold">Inspector</h2>
                                <button
                                    type="button"
                                    aria-label="Inspector schließen"
                                    onClick={() => setInspectorOpen(false)}
                                >
                                    ✕
                                </button>
                            </div>
                            {inspector}
                        </aside>
                    </>
                )}

                <CreateWorkspaceDialog onOpenChange={setIsCreateWorkspaceOpen} open={isCreateWorkspaceOpen} />
                <TemplateChoiceDialog
                    open={shortcutCollection !== null}
                    onOpenChange={(open) => {
                        if (!open) setShortcutCollection(null);
                    }}
                    onChoose={(templateId) => createShortcutCollectionEntry(templateId, shortcutCollection)}
                />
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
                                    onOpenChange={(open) =>
                                        handleWorkspaceDialogChange(open, setIsWorkspaceIconSelectorOpen)
                                    }
                                    open={isWorkspaceIconSelectorOpen}
                                    workspace={workspaceToManage}
                                />
                            </Suspense>
                        )}
                    </>
                )}
            </div>
            <GoogleCalendarEventDialog />
        </GoogleCalendarProvider>
    );
}

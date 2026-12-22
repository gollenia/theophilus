import { Dialog as DialogPrimitive } from '@base-ui/react/dialog';
import { router, usePage, usePoll } from '@inertiajs/react';
import { lazy, type ReactNode, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { GoogleCalendarProvider } from '@/components/calendar/GoogleCalendarContext';
import { GoogleCalendarEventDialog } from '@/components/calendar/GoogleCalendarEventDialog';
import { AssignedTagSelector } from '@/components/tags/TagSelector';
import { TagProvider } from '@/components/tags/tags';
import { Dialog, DialogClose, DialogOverlay, DialogPortal, DialogTitle } from '@/components/ui/dialog';
import { CollectionNavigator } from '@/components/workspace/CollectionNavigator';
import { ImportDocumentDialog } from '@/components/workspace/ImportDocumentDialog';
import { inboxPageRefreshProps, inboxSidebarRefreshProps } from '@/components/workspace/inboxRefreshProps';
import {
    findChildCreationTarget,
    findNavigationPath,
    findSiblingCreationTarget,
} from '@/components/workspace/navigationPath';
import { isWorkspaceShortcut } from '@/components/workspace/shortcuts';
import type { ArticleTreeItem, WorkspaceSummary } from '@/components/workspace/types';
import { useInboxSound } from '@/components/workspace/useInboxSound';
import { useInboxTitle } from '@/components/workspace/useInboxTitle';
import { useMobileSidebar } from '@/components/workspace/useMobileSidebar';
import {
    CreateCollectionDialog,
    CreateWorkspaceDialog,
    DeleteWorkspaceDialog,
    RenameWorkspaceDialog,
} from '@/components/workspace/WorkspaceDialogs';
import { WorkspaceSidebar } from '@/components/workspace/WorkspaceSidebar';
import { WorkspaceTopbar } from '@/components/workspace/WorkspaceTopbar';
import { store as storeArticle } from '@/routes/articles';
import { store as storeCollectionEntry } from '@/routes/collections/entries';
import { CommandPalette } from './CommandPalette';
import { isCommandShortcut } from './commands';
import { SettingsDialog } from './SettingsDialog';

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
    detailPanel?: { title: string; content: ReactNode; close: () => void };
    collectionNavigation?: { id: number; name: string } | null;
    inspectorOpenRequest?: number;
    onSetReminder?: () => void;
    onCopyPageLink?: () => void;
    onOpenPresentation?: () => void;
    onExportPdf?: () => void;
    statusIndicator?: ReactNode;
    mcpCreated?: boolean;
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
    detailPanel,
    collectionNavigation,
    inspectorOpenRequest,
    onSetReminder,
    onCopyPageLink,
    onOpenPresentation,
    onExportPdf,
    statusIndicator,
    mcpCreated,
    workspace,
    workspaces,
}: WorkspaceShellProps) {
    const page = usePage();
    useInboxSound();
    useInboxTitle(typeof page.props.inboxUnreadCount === 'number' ? page.props.inboxUnreadCount : 0);
    usePoll(30000, () => ({
        only: page.component === 'inbox/index' ? inboxPageRefreshProps : inboxSidebarRefreshProps,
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
    const isMobile = useMobileSidebar();
    const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
    const [moveArticleRequest, setMoveArticleRequest] = useState<number | null>(null);
    const previousUrl = useRef(page.url);
    useEffect(() => {
        if (previousUrl.current !== page.url) setMobileSidebarOpen(false);
        previousUrl.current = page.url;
    }, [page.url]);
    useEffect(() => {
        if (!isMobile) setMobileSidebarOpen(false);
    }, [isMobile]);
    const [isCreateWorkspaceOpen, setIsCreateWorkspaceOpen] = useState(false);
    const [shortcutError, setShortcutError] = useState('');
    const creatingShortcutEntry = useRef(false);
    const [isCreateCollectionOpen, setIsCreateCollectionOpen] = useState(false);
    const [importParent, setImportParent] = useState<ArticleTreeItem>();
    // biome-ignore lint/correctness/useExhaustiveDependencies: The selected parent belongs to the previous workspace.
    useEffect(() => {
        setImportParent(undefined);
    }, [workspace?.id]);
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

    const createArticle = useCallback(
        (parent?: ArticleTreeItem) => {
            if (!workspace || creatingShortcutEntry.current) return;
            creatingShortcutEntry.current = true;
            setShortcutError('');
            router.post(
                storeArticle.url(workspace),
                { parent_id: parent?.id ?? null },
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
        function moveArticle(event: KeyboardEvent) {
            if (!isWorkspaceShortcut(event, 'm') || !activeArticleId || !workspace) return;
            if (activeWorkspace?.role !== 'owner' && activeWorkspace?.role !== 'editor') return;
            if (event.target instanceof Element && event.target.closest('[role="dialog"], [role="alertdialog"]'))
                return;
            if (!findNavigationPath(articles, 'article', activeArticleId)) return;
            event.preventDefault();
            setIsCollapsed(false);
            if (isMobile) setMobileSidebarOpen(true);
            setMoveArticleRequest(activeArticleId);
        }
        window.addEventListener('keydown', moveArticle);
        return () => window.removeEventListener('keydown', moveArticle);
    }, [activeArticleId, activeWorkspace?.role, articles, isMobile, workspace]);

    useEffect(() => {
        function createCollection(event: KeyboardEvent) {
            if (!isWorkspaceShortcut(event, 'c')) return;
            if (!workspace || (activeWorkspace?.role !== 'owner' && activeWorkspace?.role !== 'editor')) return;
            if (
                !activeArticleId ||
                (event.target instanceof Element && event.target.closest('[role="dialog"], [role="alertdialog"]'))
            )
                return;
            const parent = findNavigationPath(articles, 'article', activeArticleId)?.at(-1);
            if (!parent) return;
            event.preventDefault();
            setMobileSidebarOpen(false);
            setCollectionParent(parent);
            setIsCreateCollectionOpen(true);
        }
        window.addEventListener('keydown', createCollection);
        return () => window.removeEventListener('keydown', createCollection);
    }, [workspace, activeWorkspace?.role, activeArticleId, articles]);

    const createAtTarget = useCallback(
        (target: NonNullable<ReturnType<typeof findSiblingCreationTarget>>) => {
            setShortcutError('');
            if (target.type === 'collection') {
                const defaultTemplate = findNavigationPath(articles, 'collection', target.id)?.at(
                    -1,
                )?.default_template_id;
                createShortcutCollectionEntry(defaultTemplate ?? null, target.id);
                return;
            }
            createArticle(target.parent);
        },
        [articles, createShortcutCollectionEntry, createArticle],
    );

    useEffect(() => {
        function createSibling(event: KeyboardEvent) {
            if (
                event.defaultPrevented ||
                event.repeat ||
                event.isComposing ||
                !event.altKey ||
                !(event.ctrlKey || event.metaKey) ||
                event.getModifierState('AltGraph') ||
                event.key.toLowerCase() !== 'n'
            )
                return;
            if (!workspace || (activeWorkspace?.role !== 'owner' && activeWorkspace?.role !== 'editor')) return;
            if (event.target instanceof Element && event.target.closest('[role="dialog"], [role="alertdialog"]'))
                return;
            if (creatingShortcutEntry.current) return;
            const target = event.shiftKey
                ? findSiblingCreationTarget(articles, activeArticleId, activeCollectionId)
                : findChildCreationTarget(articles, activeArticleId, activeCollectionId);
            if (!target) return;
            event.preventDefault();
            createAtTarget(target);
        }
        window.addEventListener('keydown', createSibling);
        return () => window.removeEventListener('keydown', createSibling);
    }, [workspace, activeWorkspace?.role, activeArticleId, activeCollectionId, articles, createAtTarget]);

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
        setMobileSidebarOpen(false);
        setWorkspaceToManage(selectedWorkspace);
        openWorkspaceDialog(setOpen);
    }

    const [tagArticleId, setTagArticleId] = useState<number>();
    const [paletteOpen, setPaletteOpen] = useState(false);
    const [settingsOpen, setSettingsOpen] = useState(false);
    useEffect(() => {
        function handleCommand(event: KeyboardEvent) {
            if (!isCommandShortcut(event)) return;
            event.preventDefault();
            event.stopPropagation();
            if (!event.repeat) {
                setMobileSidebarOpen(false);
                setPaletteOpen(true);
            }
        }
        window.addEventListener('keydown', handleCommand, true);
        return () => window.removeEventListener('keydown', handleCommand, true);
    }, []);
    const sidebar = (
        <WorkspaceSidebar
            openPanel={(panel) => {
                setMobileSidebarOpen(false);
                if (panel === 'commands') setPaletteOpen(true);
                else setSettingsOpen(true);
            }}
            moveArticleRequest={moveArticleRequest}
            onMoveArticleRequestHandled={() => setMoveArticleRequest(null)}
            activeArticleId={activeArticleId}
            activeArticleTitle={activeArticleTitle}
            activeCollectionId={activeCollectionId}
            activeWorkspace={activeWorkspace}
            articles={articles}
            isCollapsed={isMobile ? false : isCollapsed}
            isMobile={isMobile}
            onCreateArticle={() => createArticle()}
            onCreateCollection={() => {
                setMobileSidebarOpen(false);
                setCollectionParent(undefined);
                setIsCreateCollectionOpen(true);
            }}
            onCreateChild={(article) => {
                if (article.type === 'collection')
                    createShortcutCollectionEntry(article.default_template_id ?? null, article.resource_id);
                else createArticle(article);
            }}
            onCreateChildCollection={(article) => {
                setMobileSidebarOpen(false);
                setCollectionParent(article);
                setIsCreateCollectionOpen(true);
            }}
            onImportChild={(article) => {
                setMobileSidebarOpen(false);
                setImportParent(article);
            }}
            onCreateWorkspace={() => {
                setMobileSidebarOpen(false);
                setIsCreateWorkspaceOpen(true);
            }}
            onDeleteWorkspace={(selectedWorkspace) => manageWorkspace(selectedWorkspace, setIsDeleteWorkspaceOpen)}
            onEditWorkspace={(selectedWorkspace) => manageWorkspace(selectedWorkspace, setIsEditWorkspaceOpen)}
            onEditWorkspaceIcon={(selectedWorkspace) =>
                manageWorkspace(selectedWorkspace, setIsWorkspaceIconSelectorOpen)
            }
            onToggleCollapsed={() => {
                if (isMobile) setMobileSidebarOpen(false);
                else setIsCollapsed((collapsed) => !collapsed);
            }}
            workspace={workspace}
            workspaces={workspaces}
        />
    );

    return (
        <TagProvider
            active={['articles/show', 'collections/show', 'tags/index'].includes(page.component)}
            workspaceId={workspace?.id}
            articleId={page.component === 'articles/show' ? (page.props.article as { id: number })?.id : undefined}
        >
            <GoogleCalendarProvider>
                <div className="flex min-h-svh bg-background text-foreground">
                    {isMobile ? (
                        <Dialog open={mobileSidebarOpen} onOpenChange={setMobileSidebarOpen}>
                            <DialogPortal>
                                <DialogOverlay />
                                <DialogPrimitive.Popup
                                    id="mobile-workspace-sidebar"
                                    className="fixed inset-y-0 left-0 z-50 w-72 max-w-[90vw] bg-background shadow-lg outline-none transition-transform duration-200 data-[starting-style]:-translate-x-full data-[ending-style]:-translate-x-full motion-reduce:transition-none"
                                >
                                    <DialogTitle className="sr-only">Seitenleiste</DialogTitle>
                                    {sidebar}
                                    <DialogClose className="sr-only">Seitenleiste schließen</DialogClose>
                                </DialogPrimitive.Popup>
                            </DialogPortal>
                        </Dialog>
                    ) : (
                        sidebar
                    )}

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
                            activeArticleId={activeArticleId}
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
                            statusIndicator={statusIndicator}
                            mcpCreated={mcpCreated}
                            onOpenMobileSidebar={() => setMobileSidebarOpen(true)}
                            mobileSidebarOpen={mobileSidebarOpen}
                        />
                        {shortcutError && (
                            <p role="alert" className="px-4 py-2 text-sm text-destructive">
                                {shortcutError}
                            </p>
                        )}
                        <main>{children}</main>
                    </div>

                    {(detailPanel || (inspector && inspectorOpen)) && (
                        <>
                            <button
                                type="button"
                                aria-label={detailPanel ? 'Details schließen' : 'Inspector schließen'}
                                className="fixed inset-0 z-30 bg-black/30 md:hidden"
                                onClick={detailPanel?.close ?? (() => setInspectorOpen(false))}
                            />
                            <aside
                                aria-label={detailPanel?.title ?? 'Inspector'}
                                className={
                                    detailPanel
                                        ? 'fixed inset-y-0 right-0 z-40 w-full overflow-y-auto overscroll-contain border-l border-neutral-300 dark:border-neutral-700 bg-background p-5 motion-safe:animate-in motion-safe:slide-in-from-right-4 lg:sticky lg:top-0 lg:h-svh lg:w-96 lg:shrink-0'
                                        : 'fixed inset-y-0 right-0 z-40 w-80 max-w-[90vw] overflow-y-auto border-l border-neutral-300 bg-background p-4 shadow-lg md:sticky md:top-0 md:h-svh md:shrink-0 md:shadow-none dark:border-neutral-700'
                                }
                            >
                                <div className="mb-4 flex items-center justify-between">
                                    <h2 className="font-semibold">{detailPanel?.title ?? 'Inspector'}</h2>
                                    <button
                                        type="button"
                                        aria-label={detailPanel ? 'Details schließen' : 'Inspector schließen'}
                                        onClick={detailPanel?.close ?? (() => setInspectorOpen(false))}
                                    >
                                        ✕
                                    </button>
                                </div>
                                {detailPanel?.content ?? inspector}
                            </aside>
                        </>
                    )}

                    <CreateWorkspaceDialog onOpenChange={setIsCreateWorkspaceOpen} open={isCreateWorkspaceOpen} />
                    {workspace && importParent && (
                        <ImportDocumentDialog
                            key={`${workspace.id}-${importParent.id}`}
                            parent={importParent}
                            workspace={workspace}
                            onClose={() => setImportParent(undefined)}
                        />
                    )}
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
                {settingsOpen && <SettingsDialog page="profile" onClose={() => setSettingsOpen(false)} />}
                {tagArticleId && tagArticleId === activeArticleId && (
                    <AssignedTagSelector articleId={tagArticleId} close={() => setTagArticleId(undefined)} />
                )}
                {paletteOpen && (
                    <CommandPalette
                        close={() => setPaletteOpen(false)}
                        pageTitle={activeArticleTitle ?? 'Ohne Titel'}
                        pageActions={{
                            add_tag: activeArticleId ? () => setTagArticleId(activeArticleId) : undefined,
                            presentation: onOpenPresentation,
                            pdf: onExportPdf,
                            reminder: onSetReminder,
                            copy_link: onCopyPageLink,
                        }}
                        settings={() => setSettingsOpen(true)}
                        workspace={activeWorkspace}
                        workspaces={workspaces}
                        parent={
                            activeArticleId
                                ? findNavigationPath(articles, 'article', activeArticleId)?.at(-1)
                                : undefined
                        }
                        createPage={() =>
                            createAtTarget(
                                findSiblingCreationTarget(articles, activeArticleId, activeCollectionId) ?? {
                                    type: 'article',
                                },
                            )
                        }
                    />
                )}
            </GoogleCalendarProvider>
        </TagProvider>
    );
}

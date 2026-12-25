import { Link, router, usePage } from '@inertiajs/react';
import {
    ChevronDown,
    ChevronRight,
    FilePlus2,
    FileStack,
    FolderPlus,
    Image,
    Library,
    PanelLeftClose,
    PanelLeftOpen,
    X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { GoogleCalendarSidebar } from '@/components/calendar/GoogleCalendarSidebar';
import { type FolderSelection, FolderTree, folderFromUrl, type MediaFolder } from '@/components/media/FolderTree';
import { DocumentTree } from '@/components/tree/DocumentTree';
import { TemplateTree, type TemplateTreeItem } from '@/components/tree/TemplateTree';
import { Button } from '@/components/ui/button';
import { ContextMenu, ContextMenuContent, ContextMenuItem, ContextMenuTrigger } from '@/components/ui/context-menu';
import { ControlTooltip } from '@/components/ui/tooltip';
import { index as catalogIndex } from '@/routes/catalogs';
import { index as mediaIndex, options as mediaOptions, move as moveMedia } from '@/routes/media';
import { store as createFolder, destroy as deleteFolder, update as updateFolder } from '@/routes/media/folders';
import { store as createTemplate, index as templatesIndex } from '@/routes/templates';
import { FavoriteList } from './FavoriteList';
import { FileSidebar } from './FileSidebar';
import { SharedArticleList } from './SharedArticleList';
import { SidebarAccount } from './SidebarAccount';
import { SidebarResizeHandle } from './SidebarResizeHandle';
import { SidebarSection } from './SidebarSection';
import { SidebarTools } from './SidebarTools';
import { clampSidebarWidth, defaultSidebarWidth, readSidebarWidth, writeSidebarWidth } from './sidebarWidth';
import type { ArticleTreeItem, WorkspaceSummary } from './types';
import { WorkspaceCreateMenu } from './WorkspaceCreateMenu';
import { WorkspaceList } from './WorkspaceList';
import { WorkspaceSearch } from './WorkspaceSearch';

interface WorkspaceSidebarProps {
    moveArticleRequest: number | null;
    onMoveArticleRequestHandled: () => void;
    activeArticleId?: number;
    activeArticleTitle?: string;
    activeCollectionId?: number;
    activeWorkspace?: WorkspaceSummary;
    articles: ArticleTreeItem[];
    isCollapsed: boolean;
    isMobile?: boolean;
    onCreateArticle: () => void;
    onCreateCollection: () => void;
    onCreateChild: (article: ArticleTreeItem) => void;
    onCreateChildCollection: (article: ArticleTreeItem) => void;
    onImportChild: (article: ArticleTreeItem) => void;
    openPanel: (panel: 'commands' | 'settings') => void;
    onCreateWorkspace: () => void;
    onDeleteWorkspace: (workspace: WorkspaceSummary) => void;
    onEditWorkspace: (workspace: WorkspaceSummary) => void;
    onEditWorkspaceIcon: (workspace: WorkspaceSummary) => void;
    onToggleCollapsed: () => void;
    workspace?: WorkspaceSummary;
    workspaces: WorkspaceSummary[];
}

export function WorkspaceSidebar({
    moveArticleRequest,
    onMoveArticleRequestHandled,
    activeArticleId,
    activeArticleTitle,
    activeCollectionId,
    activeWorkspace,
    articles,
    isCollapsed,
    isMobile = false,
    onCreateArticle,
    onCreateCollection,
    onCreateChild,
    onCreateChildCollection,
    onImportChild,
    openPanel,
    onCreateWorkspace,
    onDeleteWorkspace,
    onEditWorkspace,
    onEditWorkspaceIcon,
    onToggleCollapsed,
    workspace,
    workspaces,
}: WorkspaceSidebarProps) {
    const { t: tc } = useTranslation('catalog');
    const { t } = useTranslation('navigation');
    const page = usePage();
    const [sidebarWidth, setSidebarWidth] = useState(() => {
        try {
            return readSidebarWidth(window.localStorage);
        } catch {
            return defaultSidebarWidth;
        }
    });
    function changeSidebarWidth(width: number) {
        const nextWidth = clampSidebarWidth(width);
        setSidebarWidth(nextWidth);
        try {
            writeSidebarWidth(window.localStorage, nextWidth);
        } catch {
            // The current width still applies when browser storage is unavailable.
        }
    }
    const unreadCount = typeof page.props.inboxUnreadCount === 'number' ? page.props.inboxUnreadCount : 0;
    const activeMedia = page.component === 'media/index';
    const [mediaExpanded, setMediaExpanded] = useState(true);
    const [templatesExpanded, setTemplatesExpanded] = useState(true);
    const templates = (page.props.templates ?? []) as TemplateTreeItem[];
    const activeTemplate =
        page.component === 'articles/show'
            ? (page.props.article as { id: number; is_template?: boolean } | undefined)
            : undefined;
    const [sidebarData, setSidebarData] = useState<{ slug: string; folders: MediaFolder[] } | null>(null);
    const [folderError, setFolderError] = useState('');
    const [folderRefresh, setFolderRefresh] = useState(0);
    const workspaceSlug = workspace?.slug;
    const isMember = Boolean(workspace?.role);
    const currentFolders =
        activeMedia && Array.isArray(page.props.folders)
            ? (page.props.folders as MediaFolder[])
            : sidebarData && sidebarData.slug === workspaceSlug
              ? sidebarData.folders
              : [];
    // biome-ignore lint/correctness/useExhaustiveDependencies: refresh after folder mutations on other pages.
    useEffect(() => {
        if (!workspaceSlug || !isMember || activeMedia) return;
        const controller = new AbortController();
        fetch(mediaOptions.url({ workspace: workspaceSlug }), {
            headers: { Accept: 'application/json' },
            signal: controller.signal,
        })
            .then((response) => {
                if (!response.ok) throw new Error();
                return response.json();
            })
            .then((data: { folders: MediaFolder[] }) => setSidebarData({ slug: workspaceSlug, folders: data.folders }))
            .catch(() => {
                if (!controller.signal.aborted) setSidebarData({ slug: workspaceSlug, folders: [] });
            });
        return () => controller.abort();
    }, [workspaceSlug, isMember, activeMedia, folderRefresh]);

    function selectFolder(folder: FolderSelection) {
        if (!workspace) return;
        router.get(mediaIndex.url({ workspace }), folder === 'all' ? {} : { folder }, {
            preserveState: activeMedia,
            preserveScroll: activeMedia,
        });
    }

    function moveItem(kind: 'asset' | 'folder', id: number, folderId: number | null) {
        if (!workspace) return;
        setFolderError('');
        const callbacks = {
            preserveScroll: true,
            onSuccess: () => setFolderRefresh((value: number) => value + 1),
            onError: () => setFolderError(t('folders.moveFailed')),
        };
        if (kind === 'asset')
            router.patch(moveMedia.url({ workspace, mediaAsset: id }), { folder_id: folderId }, callbacks);
        else router.patch(updateFolder.url({ workspace, mediaFolder: id }), { parent_id: folderId }, callbacks);
    }

    function folderAction(action: 'create' | 'rename' | 'delete', folder: MediaFolder) {
        if (!workspace) return;
        setFolderError('');
        const callbacks = {
            preserveScroll: true,
            onSuccess: () => setFolderRefresh((value: number) => value + 1),
            onError: () => setFolderError(action === 'delete' ? t('folders.notEmpty') : t('folders.saveFailed')),
        };
        if (action === 'create') {
            const name = window.prompt(t('folders.newChild'));
            if (name?.trim())
                router.post(createFolder.url({ workspace }), { name: name.trim(), parent_id: folder.id }, callbacks);
        } else if (action === 'rename') {
            const name = window.prompt(t('folders.rename'), folder.name);
            if (name?.trim())
                router.patch(updateFolder.url({ workspace, mediaFolder: folder.id }), { name: name.trim() }, callbacks);
        } else if (window.confirm(t('folders.confirm', { name: folder.name }))) {
            router.delete(deleteFolder.url({ workspace, mediaFolder: folder.id }), {
                ...callbacks,
                onSuccess: () => {
                    setFolderRefresh((value) => value + 1);
                    if (activeMedia && folderFromUrl(page.url) === folder.id) selectFolder('all');
                },
            });
        }
    }

    function createRootFolder() {
        if (!workspace) return;
        const name = window.prompt(t('folders.new'));
        if (!name?.trim()) return;
        setFolderError('');
        router.post(
            createFolder.url({ workspace }),
            { name: name.trim(), parent_id: null },
            {
                preserveScroll: true,
                onSuccess: () => {
                    setMediaExpanded(true);
                    setFolderRefresh((value) => value + 1);
                },
                onError: () => setFolderError(t('folders.createFailed')),
            },
        );
    }
    const toggleLabel = t(isMobile ? 'sidebar.close' : isCollapsed ? 'sidebar.expand' : 'sidebar.collapse');
    const tools = (
        <SidebarTools
            component={page.component}
            unreadCount={unreadCount}
            mobile={isMobile}
            onNavigate={onToggleCollapsed}
        />
    );
    const search = <WorkspaceSearch workspace={isMember ? workspace : undefined} workspaces={workspaces} />;
    return (
        <aside
            className={
                isMobile
                    ? 'flex size-full flex-col bg-stone-50 px-3 pt-[max(0.5rem,env(safe-area-inset-top))] pb-[max(0.5rem,env(safe-area-inset-bottom))] dark:bg-card'
                    : `sticky top-0 flex h-svh max-w-full shrink-0 flex-col self-start border-r border-stone-200 bg-stone-50 p-3 dark:border-border dark:bg-card ${isCollapsed ? 'w-14' : ''}`
            }
            style={!isCollapsed && !isMobile ? { width: sidebarWidth } : undefined}
        >
            {!isCollapsed && !isMobile && (
                <SidebarResizeHandle width={sidebarWidth} onWidthChange={changeSidebarWidth} />
            )}
            <div className="flex shrink-0 items-center justify-between gap-1">
                {isMobile && (
                    <>
                        <SidebarAccount openPanel={openPanel} variant="mobile" />
                        <div className="min-w-0 flex-1 [&>button]:mt-0 [&>button]:h-11 [&>button]:text-base [&_kbd]:hidden">
                            {search}
                        </div>
                    </>
                )}
                <ControlTooltip label={toggleLabel}>
                    <Button
                        aria-label={toggleLabel}
                        onClick={onToggleCollapsed}
                        size="icon-sm"
                        className={isMobile ? 'size-11' : undefined}
                        variant="ghost"
                    >
                        {isMobile ? (
                            <X aria-hidden className="size-5" />
                        ) : isCollapsed ? (
                            <PanelLeftOpen aria-hidden />
                        ) : (
                            <PanelLeftClose aria-hidden />
                        )}
                    </Button>
                </ControlTooltip>
                {!isMobile && !isCollapsed && tools}
            </div>
            {!isCollapsed && (
                <div
                    className={
                        isMobile
                            ? 'min-h-0 flex-1 overflow-y-auto overscroll-contain [&_a]:min-h-11 [&_button]:min-h-11 [&_button]:min-w-11 [&_a]:text-base [&_svg]:size-5'
                            : 'min-h-0 flex-1 overflow-y-auto'
                    }
                >
                    {!isMobile && search}
                    <WorkspaceList
                        createMenu={
                            <WorkspaceCreateMenu
                                hasWorkspace={isMember}
                                onCreateArticle={onCreateArticle}
                                onCreateCollection={onCreateCollection}
                                onCreateWorkspace={onCreateWorkspace}
                            />
                        }
                        activeWorkspace={activeWorkspace}
                        onDelete={onDeleteWorkspace}
                        onEdit={onEditWorkspace}
                        onEditIcon={onEditWorkspaceIcon}
                        workspaces={workspaces}
                    />
                    <GoogleCalendarSidebar />
                    <SharedArticleList activeArticleId={activeArticleId} />
                    {workspace && isMember && <FavoriteList workspace={workspace} activeArticleId={activeArticleId} />}
                    {workspace && isMember && (
                        <SidebarSection title={t('sidebar.documents')} sectionKey="documents">
                            <nav aria-label={t('sidebar.documents')} className="mt-2">
                                <DocumentTree
                                    moveArticleRequest={moveArticleRequest}
                                    onMoveArticleRequestHandled={onMoveArticleRequestHandled}
                                    onCreateArticle={onCreateArticle}
                                    key={workspace.id}
                                    activeArticleId={activeArticleId}
                                    activeArticleTitle={activeArticleTitle}
                                    activeCollectionId={activeCollectionId}
                                    articles={articles}
                                    onCreateChild={onCreateChild}
                                    onCreateChildCollection={onCreateChildCollection}
                                    onImportChild={onImportChild}
                                    workspace={workspace}
                                />
                            </nav>
                        </SidebarSection>
                    )}
                    {workspace && isMember && (
                        <SidebarSection title={t('sidebar.extras')} sectionKey="extras" className="mt-6">
                            <ContextMenu>
                                <ContextMenuTrigger>
                                    <div className="mt-2 flex items-center">
                                        <button
                                            type="button"
                                            className="flex size-6 items-center justify-center"
                                            aria-label={
                                                templatesExpanded
                                                    ? t('sidebar.collapseTemplates')
                                                    : t('sidebar.expandTemplates')
                                            }
                                            aria-expanded={templatesExpanded}
                                            onClick={() => setTemplatesExpanded((open) => !open)}
                                        >
                                            {templatesExpanded ? (
                                                <ChevronDown className="size-4" />
                                            ) : (
                                                <ChevronRight className="size-4" />
                                            )}
                                        </button>
                                        <Link
                                            href={templatesIndex.url({ workspace })}
                                            className="flex flex-1 items-center gap-1.5 rounded-md px-1.5 py-1 text-sm hover:bg-accent/50"
                                        >
                                            <FileStack className="size-4" aria-hidden="true" /> {t('sidebar.templates')}
                                        </Link>
                                    </div>
                                </ContextMenuTrigger>
                                {workspace.role !== 'viewer' && (
                                    <ContextMenuContent>
                                        <ContextMenuItem onClick={() => router.post(createTemplate.url({ workspace }))}>
                                            <FilePlus2 /> {t('sidebar.newTemplate')}
                                        </ContextMenuItem>
                                    </ContextMenuContent>
                                )}
                            </ContextMenu>
                            {templatesExpanded && (
                                <TemplateTree
                                    workspace={workspace}
                                    templates={templates}
                                    activeId={activeTemplate?.is_template ? activeTemplate.id : undefined}
                                />
                            )}
                            <ContextMenu>
                                <ContextMenuTrigger>
                                    <div className="mt-2 flex items-center">
                                        <button
                                            type="button"
                                            className="flex size-6 items-center justify-center"
                                            aria-label={
                                                mediaExpanded ? t('folders.collapseMedia') : t('folders.expandMedia')
                                            }
                                            aria-expanded={mediaExpanded}
                                            onClick={() => setMediaExpanded((open) => !open)}
                                        >
                                            {mediaExpanded ? (
                                                <ChevronDown className="size-4" />
                                            ) : (
                                                <ChevronRight className="size-4" />
                                            )}
                                        </button>
                                        <Link
                                            href={mediaIndex.url({ workspace })}
                                            aria-current={activeMedia ? 'page' : undefined}
                                            className="flex flex-1 items-center gap-1.5 rounded-md px-1.5 py-1 text-sm"
                                        >
                                            <Image aria-hidden="true" className="size-4" />
                                            {t('sidebar.media')}
                                        </Link>
                                    </div>
                                </ContextMenuTrigger>
                                {workspace.role !== 'viewer' && (
                                    <ContextMenuContent>
                                        <ContextMenuItem onClick={createRootFolder}>
                                            <FolderPlus /> {t('folders.create')}
                                        </ContextMenuItem>
                                    </ContextMenuContent>
                                )}
                            </ContextMenu>
                            {mediaExpanded && (
                                <div>
                                    <FolderTree
                                        indentationOffset={20}
                                        folders={currentFolders}
                                        selected={activeMedia ? folderFromUrl(page.url) : null}
                                        onSelect={selectFolder}
                                        editable={workspace.role !== 'viewer'}
                                        onDropItem={moveItem}
                                        onFolderAction={folderAction}
                                    />
                                    {folderError && (
                                        <p role="alert" className="px-2 text-xs text-destructive">
                                            {folderError}
                                        </p>
                                    )}
                                </div>
                            )}
                            <FileSidebar workspace={workspace} />
                            <Link
                                href={catalogIndex.url({ workspace })}
                                className="mt-2 flex items-center gap-1.5 rounded-md py-1 pl-7 text-sm hover:bg-accent/50 aria-[current=page]:bg-accent"
                                aria-current={page.component === 'catalogs/index' ? 'page' : undefined}
                            >
                                <Library className="size-4" />
                                {tc('title')}
                            </Link>
                        </SidebarSection>
                    )}
                </div>
            )}
            {isMobile ? (
                tools
            ) : (
                <SidebarAccount openPanel={openPanel} variant={isCollapsed ? 'collapsed' : 'expanded'} />
            )}
        </aside>
    );
}

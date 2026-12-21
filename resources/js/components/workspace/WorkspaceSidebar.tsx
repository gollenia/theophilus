import { Link, router, usePage } from '@inertiajs/react';
import {
    CalendarDays,
    ChevronDown,
    ChevronRight,
    FilePlus2,
    FileStack,
    FolderPlus,
    Image,
    Inbox,
    Lightbulb,
    ListChecks,
    PanelLeftClose,
    PanelLeftOpen,
    Tags,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { GoogleCalendarSidebar } from '@/components/calendar/GoogleCalendarSidebar';
import { type FolderSelection, FolderTree, folderFromUrl, type MediaFolder } from '@/components/media/FolderTree';
import { DocumentTree } from '@/components/tree/DocumentTree';
import { TemplateTree, type TemplateTreeItem } from '@/components/tree/TemplateTree';
import { Button } from '@/components/ui/button';
import { ContextMenu, ContextMenuContent, ContextMenuItem, ContextMenuTrigger } from '@/components/ui/context-menu';
import { index as calendarIndex } from '@/routes/google-calendar';
import { page as ideasPage } from '@/routes/ideas';
import { index as inboxIndex } from '@/routes/inbox';
import { index as mediaIndex, options as mediaOptions, move as moveMedia } from '@/routes/media';
import { store as createFolder, destroy as deleteFolder, update as updateFolder } from '@/routes/media/folders';
import { page as tasksPage } from '@/routes/tasks';
import { store as createTemplate, index as templatesIndex } from '@/routes/templates';
import { FavoriteList } from './FavoriteList';
import { FileSidebar } from './FileSidebar';
import { SharedArticleList } from './SharedArticleList';
import { SidebarAccount } from './SidebarAccount';
import { SidebarResizeHandle } from './SidebarResizeHandle';
import { SidebarSection } from './SidebarSection';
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
            onError: () => setFolderError('Verschieben nicht möglich. Prüfe den Zielordner.'),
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
            onError: () =>
                setFolderError(
                    action === 'delete'
                        ? 'Nur leere Ordner können gelöscht werden.'
                        : 'Der Ordner konnte nicht gespeichert werden.',
                ),
        };
        if (action === 'create') {
            const name = window.prompt('Name des neuen Unterordners:');
            if (name?.trim())
                router.post(createFolder.url({ workspace }), { name: name.trim(), parent_id: folder.id }, callbacks);
        } else if (action === 'rename') {
            const name = window.prompt('Neuer Ordnername:', folder.name);
            if (name?.trim())
                router.patch(updateFolder.url({ workspace, mediaFolder: folder.id }), { name: name.trim() }, callbacks);
        } else if (window.confirm(`Ordner „${folder.name}“ löschen?`)) {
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
        const name = window.prompt('Name des neuen Ordners:');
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
                onError: () => setFolderError('Der Ordner konnte nicht erstellt werden.'),
            },
        );
    }
    return (
        <aside
            className={`sticky top-0 flex h-svh max-w-full shrink-0 flex-col self-start border-r border-stone-200 bg-stone-50 p-3 dark:border-border dark:bg-card ${isCollapsed ? 'w-14' : isMobile ? 'w-72' : ''}`}
            style={!isCollapsed && !isMobile ? { width: sidebarWidth } : undefined}
        >
            {!isCollapsed && !isMobile && (
                <SidebarResizeHandle width={sidebarWidth} onWidthChange={changeSidebarWidth} />
            )}
            <div className="flex items-center justify-between gap-1">
                <Button
                    aria-label={
                        isMobile
                            ? 'Seitenleiste schließen'
                            : isCollapsed
                              ? 'Seitenleiste ausklappen'
                              : 'Seitenleiste einklappen'
                    }
                    onClick={onToggleCollapsed}
                    size="icon-sm"
                    title={
                        isMobile
                            ? 'Seitenleiste schließen'
                            : isCollapsed
                              ? 'Seitenleiste ausklappen'
                              : 'Seitenleiste einklappen'
                    }
                    variant="ghost"
                >
                    {isCollapsed ? <PanelLeftOpen aria-hidden="true" /> : <PanelLeftClose aria-hidden="true" />}
                </Button>
                {!isCollapsed && (
                    <div className="flex items-center gap-1">
                        <Button
                            aria-label={unreadCount ? `Posteingang, ${unreadCount} ungelesen` : 'Posteingang'}
                            size="icon-sm"
                            title="Posteingang"
                            variant="ghost"
                            className="relative"
                            render={<Link href={inboxIndex()} />}
                        >
                            <Inbox aria-hidden="true" />
                            {unreadCount > 0 && (
                                <span
                                    aria-hidden="true"
                                    className="absolute top-0 right-0 size-2 rounded-full bg-blue-400"
                                />
                            )}
                        </Button>
                        <Button
                            aria-label="Kalender"
                            size="icon-sm"
                            title="Kalender"
                            variant="ghost"
                            render={<Link href={calendarIndex()} />}
                        >
                            <CalendarDays aria-hidden="true" />
                        </Button>
                        <Button
                            aria-label="Aufgaben"
                            title="Aufgaben"
                            size="icon-sm"
                            variant={page.component.startsWith('tasks/') ? 'secondary' : 'ghost'}
                            render={
                                <Link
                                    href={tasksPage()}
                                    aria-current={page.component.startsWith('tasks/') ? 'page' : undefined}
                                />
                            }
                        >
                            <ListChecks aria-hidden="true" />
                        </Button>
                        <Button
                            aria-label="Ideen"
                            title="Ideen"
                            size="icon-sm"
                            variant={page.component.startsWith('ideas/') ? 'secondary' : 'ghost'}
                            render={
                                <Link
                                    href={ideasPage()}
                                    aria-current={page.component.startsWith('ideas/') ? 'page' : undefined}
                                />
                            }
                        >
                            <Lightbulb aria-hidden="true" />
                        </Button>
                        <Button
                            aria-label="Tags"
                            title="Tags"
                            size="icon-sm"
                            variant={page.component.startsWith('tags/') ? 'secondary' : 'ghost'}
                            render={
                                <Link
                                    href="/tags"
                                    aria-current={page.component.startsWith('tags/') ? 'page' : undefined}
                                />
                            }
                        >
                            <Tags aria-hidden="true" />
                        </Button>
                    </div>
                )}
            </div>

            {!isCollapsed && (
                <div className="min-h-0 flex-1 overflow-y-auto">
                    <WorkspaceSearch workspace={isMember ? workspace : undefined} workspaces={workspaces} />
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
                        <SidebarSection title="Dokumente" sectionKey="documents">
                            <nav aria-label="Dokumente" className="mt-2">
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
                        <SidebarSection title="Extras" sectionKey="extras" className="mt-6">
                            <ContextMenu>
                                <ContextMenuTrigger>
                                    <div className="mt-2 flex items-center">
                                        <button
                                            type="button"
                                            className="flex size-6 items-center justify-center"
                                            aria-label={
                                                templatesExpanded ? 'Vorlagen einklappen' : 'Vorlagen ausklappen'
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
                                            <FileStack className="size-4" aria-hidden="true" /> Vorlagen
                                        </Link>
                                    </div>
                                </ContextMenuTrigger>
                                {workspace.role !== 'viewer' && (
                                    <ContextMenuContent>
                                        <ContextMenuItem onClick={() => router.post(createTemplate.url({ workspace }))}>
                                            <FilePlus2 /> Neue Vorlage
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
                                                mediaExpanded ? 'Medienordner einklappen' : 'Medienordner ausklappen'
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
                                            Medien
                                        </Link>
                                    </div>
                                </ContextMenuTrigger>
                                {workspace.role !== 'viewer' && (
                                    <ContextMenuContent>
                                        <ContextMenuItem onClick={createRootFolder}>
                                            <FolderPlus /> Ordner erstellen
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
                        </SidebarSection>
                    )}
                </div>
            )}
            <SidebarAccount openPanel={openPanel} collapsed={isCollapsed} />
        </aside>
    );
}

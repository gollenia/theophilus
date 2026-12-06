import { Link, router, usePage } from '@inertiajs/react';
import {
    ChevronDown,
    ChevronRight,
    FilePlus2,
    FileStack,
    FolderPlus,
    Image,
    Inbox,
    PanelLeftClose,
    PanelLeftOpen,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { type FolderSelection, FolderTree, folderFromUrl, type MediaFolder } from '@/components/media/FolderTree';
import { DocumentTree } from '@/components/tree/DocumentTree';
import { TemplateTree, type TemplateTreeItem } from '@/components/tree/TemplateTree';
import { Button } from '@/components/ui/button';
import { ContextMenu, ContextMenuContent, ContextMenuItem, ContextMenuTrigger } from '@/components/ui/context-menu';
import { index as mediaIndex, options as mediaOptions, move as moveMedia } from '@/routes/media';
import { store as createFolder, destroy as deleteFolder, update as updateFolder } from '@/routes/media/folders';
import { store as createTemplate, index as templatesIndex } from '@/routes/templates';
import type { ArticleTreeItem, WorkspaceSummary } from './types';
import { WorkspaceCreateMenu } from './WorkspaceCreateMenu';
import { WorkspaceList } from './WorkspaceList';
import { WorkspaceSearch } from './WorkspaceSearch';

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
    onDeleteWorkspace: (workspace: WorkspaceSummary) => void;
    onEditWorkspace: (workspace: WorkspaceSummary) => void;
    onEditWorkspaceIcon: (workspace: WorkspaceSummary) => void;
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
    const page = usePage();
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
    const currentFolders =
        activeMedia && Array.isArray(page.props.folders)
            ? (page.props.folders as MediaFolder[])
            : sidebarData && sidebarData.slug === workspaceSlug
              ? sidebarData.folders
              : [];
    // biome-ignore lint/correctness/useExhaustiveDependencies: refresh after folder mutations on other pages.
    useEffect(() => {
        if (!workspaceSlug || activeMedia) return;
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
    }, [workspaceSlug, activeMedia, folderRefresh]);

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
            className={`sticky top-0 flex h-svh shrink-0 flex-col self-start border-r border-stone-200 bg-stone-50 p-3 transition-[width] dark:border-border dark:bg-card ${isCollapsed ? 'w-14' : 'w-72'}`}
        >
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
                        <Button
                            aria-label="Posteingang (demnächst verfügbar)"
                            disabled
                            size="icon-sm"
                            title="Posteingang (demnächst verfügbar)"
                            variant="ghost"
                        >
                            <Inbox aria-hidden="true" />
                        </Button>
                        <WorkspaceCreateMenu
                            hasWorkspace={Boolean(workspace)}
                            onCreateArticle={onCreateArticle}
                            onCreateCollection={onCreateCollection}
                            onCreateWorkspace={onCreateWorkspace}
                        />
                    </div>
                )}
            </div>

            {!isCollapsed && (
                <div className="min-h-0 flex-1 overflow-y-auto">
                    <WorkspaceSearch workspace={workspace} />
                    <WorkspaceList
                        activeWorkspace={activeWorkspace}
                        onDelete={onDeleteWorkspace}
                        onEdit={onEditWorkspace}
                        onEditIcon={onEditWorkspaceIcon}
                        workspaces={workspaces}
                    />
                    <div className="mt-5">
                        <p className="px-2.5 text-xs font-medium text-muted-foreground">Dokumente</p>
                        {workspace ? (
                            <nav aria-label="Dokumente" className="mt-2">
                                <DocumentTree
                                    key={workspace.id}
                                    activeArticleId={activeArticleId}
                                    activeCollectionId={activeCollectionId}
                                    articles={articles}
                                    onCreateChild={onCreateChild}
                                    onCreateChildCollection={onCreateChildCollection}
                                    workspace={workspace}
                                />
                            </nav>
                        ) : (
                            <p className="px-2.5 pt-2 text-sm text-muted-foreground">Wähle einen Workspace aus.</p>
                        )}
                        {workspace && (
                            <div className="mt-6">
                                <p className="px-2.5 text-xs font-medium text-muted-foreground">Extras</p>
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
                                            <ContextMenuItem
                                                onClick={() => router.post(createTemplate.url({ workspace }))}
                                            >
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
                                                    mediaExpanded
                                                        ? 'Medienordner einklappen'
                                                        : 'Medienordner ausklappen'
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
                            </div>
                        )}
                    </div>
                </div>
            )}
        </aside>
    );
}

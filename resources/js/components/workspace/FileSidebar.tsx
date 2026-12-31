import { Link, router, usePage } from '@inertiajs/react';
import { ChevronDown, ChevronRight, Files, FolderPlus } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { type FolderSelection, FolderTree, folderFromUrl, type MediaFolder } from '@/components/media/FolderTree';
import { ContextMenu, ContextMenuContent, ContextMenuItem, ContextMenuTrigger } from '@/components/ui/context-menu';
import type { WorkspaceSummary } from '@/components/workspace/types';
import { index, move, options } from '@/routes/files';
import { update } from '@/routes/files/folders';
import { useFolderDialog } from './FolderDialog';
import { useSidebarSection } from './useSidebarSection';

export function FileSidebar({ workspace }: { workspace: WorkspaceSummary }) {
    const { t } = useTranslation('navigation');
    const page = usePage();
    const active = page.component === 'files/index';
    const [expanded, setExpanded] = useSidebarSection('files');
    const [loaded, setLoaded] = useState<{ slug: string; folders: MediaFolder[] } | null>(null);
    const [refresh, setRefresh] = useState(0);
    const [error, setError] = useState('');
    const folders =
        active && Array.isArray(page.props.folders)
            ? (page.props.folders as MediaFolder[])
            : loaded?.slug === workspace.slug
              ? loaded.folders
              : [];
    useEffect(() => {
        if (!expanded || active) return;
        const controller = new AbortController();
        fetch(options.url({ workspace: workspace.slug }, { query: { folders_only: 1 } }), {
            headers: { Accept: 'application/json' },
            signal: controller.signal,
        })
            .then((response) => {
                if (!response.ok) throw new Error();
                return response.json();
            })
            .then((data: { folders: MediaFolder[] }) => setLoaded({ slug: workspace.slug, folders: data.folders }))
            .catch(() => {
                if (!controller.signal.aborted) setLoaded({ slug: workspace.slug, folders: [] });
            });
        return () => controller.abort();
    }, [workspace.slug, active, expanded, refresh]);

    function select(folder: FolderSelection) {
        router.get(index.url({ workspace }), folder === 'all' ? {} : { folder }, {
            preserveState: active,
            preserveScroll: active,
        });
    }
    function moveItem(kind: 'asset' | 'folder', id: number, folderId: number | null) {
        setError('');
        const callbacks = {
            preserveScroll: true,
            onSuccess: () => setRefresh((value: number) => value + 1),
            onError: () => setError(t('folders.moveFailed')),
        };
        if (kind === 'asset')
            router.patch(move.url({ workspace, workspaceFile: id }), { folder_id: folderId }, callbacks);
        else router.patch(update.url({ workspace, fileFolder: id }), { parent_id: folderId }, callbacks);
    }
    const foldersDialog = useFolderDialog(
        'files',
        workspace.slug,
        ({ action, folder }) => {
            if (action === 'create' && !folder) setExpanded(true);
            setRefresh((value) => value + 1);
            if (action === 'delete' && active && folderFromUrl(page.url) === folder.id) select('all');
        },
        () => setError(''),
    );

    return (
        <>
            <ContextMenu>
                <ContextMenuTrigger>
                    <div className="mt-2 flex items-center">
                        <button
                            type="button"
                            className="flex size-6 items-center justify-center"
                            aria-label={expanded ? t('folders.collapseFiles') : t('folders.expandFiles')}
                            aria-expanded={expanded}
                            onClick={() => setExpanded(!expanded)}
                        >
                            {expanded ? (
                                <ChevronDown className="size-3.5 text-muted-foreground" />
                            ) : (
                                <ChevronRight className="size-3.5 text-muted-foreground" />
                            )}
                        </button>
                        <Link
                            href={index.url({ workspace })}
                            aria-current={active ? 'page' : undefined}
                            className="flex flex-1 items-center gap-1.5 rounded-md px-1.5 py-1 text-sm hover:bg-accent/50"
                        >
                            <Files aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
                            {t('sidebar.files')}
                        </Link>
                    </div>
                </ContextMenuTrigger>
                {workspace.role !== 'viewer' && (
                    <ContextMenuContent>
                        <ContextMenuItem onClick={foldersDialog.createRoot}>
                            <FolderPlus /> {t('folders.create')}
                        </ContextMenuItem>
                    </ContextMenuContent>
                )}
            </ContextMenu>
            {foldersDialog.dialog}
            {expanded && (
                <div>
                    <FolderTree
                        indentationOffset={20}
                        folders={folders}
                        selected={active ? folderFromUrl(page.url) : null}
                        onSelect={select}
                        editable={workspace.role !== 'viewer'}
                        onDropItem={moveItem}
                        onFolderAction={foldersDialog.folderAction}
                        allLabel={t('folders.allFiles')}
                        ariaLabel={t('folders.files')}
                        dragType="application/x-workspace-file"
                    />
                    {error && (
                        <p role="alert" className="px-2 text-xs text-destructive">
                            {error}
                        </p>
                    )}
                </div>
            )}
        </>
    );
}

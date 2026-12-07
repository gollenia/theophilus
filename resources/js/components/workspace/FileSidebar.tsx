import { Link, router, usePage } from '@inertiajs/react';
import { ChevronDown, ChevronRight, Files, FolderPlus } from 'lucide-react';
import { useEffect, useState } from 'react';
import { type FolderSelection, FolderTree, folderFromUrl, type MediaFolder } from '@/components/media/FolderTree';
import { ContextMenu, ContextMenuContent, ContextMenuItem, ContextMenuTrigger } from '@/components/ui/context-menu';
import type { WorkspaceSummary } from '@/components/workspace/types';
import { index, move, options } from '@/routes/files';
import { destroy, store, update } from '@/routes/files/folders';

export function FileSidebar({ workspace }: { workspace: WorkspaceSummary }) {
    const page = usePage();
    const active = page.component === 'files/index';
    const [expanded, setExpanded] = useState(true);
    const [loaded, setLoaded] = useState<{ slug: string; folders: MediaFolder[] } | null>(null);
    const [refresh, setRefresh] = useState(0);
    const [error, setError] = useState('');
    const folders =
        active && Array.isArray(page.props.folders)
            ? (page.props.folders as MediaFolder[])
            : loaded?.slug === workspace.slug
              ? loaded.folders
              : [];
    // biome-ignore lint/correctness/useExhaustiveDependencies: refresh changes after mutations from other pages.
    useEffect(() => {
        if (active) return;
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
    }, [workspace.slug, active, refresh]);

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
            onError: () => setError('Verschieben nicht möglich. Prüfe den Zielordner.'),
        };
        if (kind === 'asset')
            router.patch(move.url({ workspace, workspaceFile: id }), { folder_id: folderId }, callbacks);
        else router.patch(update.url({ workspace, fileFolder: id }), { parent_id: folderId }, callbacks);
    }
    function folderAction(action: 'create' | 'rename' | 'delete', folder: MediaFolder) {
        setError('');
        const callbacks = {
            preserveScroll: true,
            onSuccess: () => setRefresh((value: number) => value + 1),
            onError: () =>
                setError(
                    action === 'delete'
                        ? 'Nur leere Ordner können gelöscht werden.'
                        : 'Der Ordner konnte nicht gespeichert werden.',
                ),
        };
        if (action === 'create') {
            const name = window.prompt('Name des neuen Unterordners:');
            if (name?.trim())
                router.post(store.url({ workspace }), { name: name.trim(), parent_id: folder.id }, callbacks);
        } else if (action === 'rename') {
            const name = window.prompt('Neuer Ordnername:', folder.name);
            if (name?.trim())
                router.patch(update.url({ workspace, fileFolder: folder.id }), { name: name.trim() }, callbacks);
        } else if (window.confirm(`Ordner „${folder.name}“ löschen?`)) {
            router.delete(destroy.url({ workspace, fileFolder: folder.id }), {
                ...callbacks,
                onSuccess: () => {
                    setRefresh((value) => value + 1);
                    if (active && folderFromUrl(page.url) === folder.id) select('all');
                },
            });
        }
    }
    function createFolder() {
        const name = window.prompt('Name des neuen Ordners:');
        if (!name?.trim()) return;
        setError('');
        router.post(
            store.url({ workspace }),
            { name: name.trim(), parent_id: null },
            {
                preserveScroll: true,
                onSuccess: () => {
                    setExpanded(true);
                    setRefresh((value) => value + 1);
                },
                onError: () => setError('Der Ordner konnte nicht erstellt werden.'),
            },
        );
    }
    return (
        <>
            <ContextMenu>
                <ContextMenuTrigger>
                    <div className="mt-2 flex items-center">
                        <button
                            type="button"
                            className="flex size-6 items-center justify-center"
                            aria-label={expanded ? 'Dateiordner einklappen' : 'Dateiordner ausklappen'}
                            aria-expanded={expanded}
                            onClick={() => setExpanded((open) => !open)}
                        >
                            {expanded ? <ChevronDown className="size-4" /> : <ChevronRight className="size-4" />}
                        </button>
                        <Link
                            href={index.url({ workspace })}
                            aria-current={active ? 'page' : undefined}
                            className="flex flex-1 items-center gap-1.5 rounded-md px-1.5 py-1 text-sm hover:bg-accent/50"
                        >
                            <Files aria-hidden="true" className="size-4" />
                            Dateien
                        </Link>
                    </div>
                </ContextMenuTrigger>
                {workspace.role !== 'viewer' && (
                    <ContextMenuContent>
                        <ContextMenuItem onClick={createFolder}>
                            <FolderPlus /> Ordner erstellen
                        </ContextMenuItem>
                    </ContextMenuContent>
                )}
            </ContextMenu>
            {expanded && (
                <div>
                    <FolderTree
                        indentationOffset={20}
                        folders={folders}
                        selected={active ? folderFromUrl(page.url) : null}
                        onSelect={select}
                        editable={workspace.role !== 'viewer'}
                        onDropItem={moveItem}
                        onFolderAction={folderAction}
                        allLabel="Alle Dateien"
                        ariaLabel="Dateiordner"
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

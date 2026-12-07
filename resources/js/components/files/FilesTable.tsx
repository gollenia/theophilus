import { type SortingState, useTable } from '@tanstack/react-table';
import {
    ArrowDown,
    ArrowUp,
    ArrowUpDown,
    Download,
    FileArchive,
    FileAudio,
    FileCode,
    FileSpreadsheet,
    FileText,
    FileVideo,
    Folder,
    FolderInput,
    Link2,
    Presentation,
    Trash2,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { folderPath, type MediaFolder } from '@/components/media/FolderTree';
import { DataGrid, dataGridFeatures } from '@/components/reui/data-grid/data-grid';
import { DataGridTable } from '@/components/reui/data-grid/data-grid-table';
import { Button } from '@/components/ui/button';
import {
    ContextMenu,
    ContextMenuContent,
    ContextMenuItem,
    ContextMenuSeparator,
    ContextMenuSub,
    ContextMenuSubContent,
    ContextMenuSubTrigger,
    ContextMenuTrigger,
} from '@/components/ui/context-menu';
import { download } from '@/routes/files';

export type WorkspaceFile = {
    id: number;
    original_name: string;
    folder_id: number | null;
    mime_type: string;
    size: number;
    created_at: string;
    usages: { id: number; title: string; deleted: boolean }[];
};

function fileIcon(name: string) {
    const extension = name.split('.').pop()?.toLowerCase() ?? '';
    if (['zip', '7z', 'rar', 'tar', 'gz'].includes(extension)) return FileArchive;
    if (['xls', 'xlsx', 'ods', 'csv', 'tsv'].includes(extension)) return FileSpreadsheet;
    if (['ppt', 'pptx', 'odp'].includes(extension)) return Presentation;
    if (['gpx', 'kml', 'json', 'xml'].includes(extension)) return FileCode;
    if (['mp3', 'wav', 'ogg'].includes(extension)) return FileAudio;
    if (['mp4', 'mov'].includes(extension)) return FileVideo;
    return FileText;
}
function fileSize(bytes: number) {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toLocaleString('de-AT', { maximumFractionDigits: 1 })} KB`;
    return `${(bytes / (1024 * 1024)).toLocaleString('de-AT', { maximumFractionDigits: 1 })} MB`;
}
function SortHeader({
    label,
    column,
}: {
    label: string;
    column: { getIsSorted: () => false | 'asc' | 'desc'; toggleSorting: (desc?: boolean) => void };
}) {
    const direction = column.getIsSorted();
    const Icon = direction === 'asc' ? ArrowUp : direction === 'desc' ? ArrowDown : ArrowUpDown;
    return (
        <Button
            type="button"
            variant="ghost"
            size="sm"
            className="-ml-2 h-8 gap-1"
            onClick={() => column.toggleSorting()}
        >
            {label}
            <Icon aria-hidden="true" className="size-3.5 text-muted-foreground" />
        </Button>
    );
}

export function FilesTable({
    files,
    folders,
    workspace,
    canEdit,
    onMove,
    onDelete,
    onShowUsage,
    onError,
}: {
    files: WorkspaceFile[];
    folders: MediaFolder[];
    workspace: { slug: string };
    canEdit: boolean;
    onMove: (file: WorkspaceFile, folderId: number | null) => void;
    onDelete: (file: WorkspaceFile) => void;
    onShowUsage: (file: WorkspaceFile) => void;
    onError: (message: string) => void;
}) {
    const [sorting, setSorting] = useState<SortingState>([{ id: 'created_at', desc: true }]);
    const [contextFileId, setContextFileId] = useState<number | null>(null);
    const contextFile = files.find((file) => file.id === contextFileId);
    const columns = useMemo(
        () => [
            {
                id: 'name',
                accessorFn: (file: WorkspaceFile) => file.original_name,
                header: ({ column }: { column: Parameters<typeof SortHeader>[0]['column'] }) => (
                    <SortHeader label="Name" column={column} />
                ),
                cell: ({ row }: { row: { original: WorkspaceFile } }) => {
                    const file = row.original;
                    const Icon = fileIcon(file.original_name);
                    return (
                        <div className="flex min-w-0 items-center gap-2">
                            <Icon className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                            <a
                                className="min-w-0 truncate font-medium hover:underline"
                                href={download.url({ workspace, workspaceFile: file.id })}
                                title={file.original_name}
                                draggable={canEdit}
                                onDragStart={(event) => {
                                    event.dataTransfer.effectAllowed = 'move';
                                    event.dataTransfer.setData(
                                        'application/x-workspace-file',
                                        JSON.stringify({ kind: 'asset', id: file.id }),
                                    );
                                }}
                            >
                                {file.original_name}
                            </a>
                        </div>
                    );
                },
            },
            {
                id: 'type',
                accessorFn: (file: WorkspaceFile) =>
                    file.original_name.includes('.') ? (file.original_name.split('.').pop()?.toUpperCase() ?? '') : '',
                header: ({ column }: { column: Parameters<typeof SortHeader>[0]['column'] }) => (
                    <SortHeader label="Typ" column={column} />
                ),
                cell: ({ getValue }: { getValue: () => unknown }) => (
                    <span className="text-muted-foreground">{String(getValue()) || '–'}</span>
                ),
            },
            {
                id: 'size',
                accessorFn: (file: WorkspaceFile) => Number(file.size),
                header: ({ column }: { column: Parameters<typeof SortHeader>[0]['column'] }) => (
                    <SortHeader label="Größe" column={column} />
                ),
                cell: ({ row }: { row: { original: WorkspaceFile } }) => (
                    <span className="whitespace-nowrap text-muted-foreground">{fileSize(row.original.size)}</span>
                ),
            },
            {
                id: 'folder',
                accessorFn: (file: WorkspaceFile) => folderPath(folders, file.folder_id),
                header: ({ column }: { column: Parameters<typeof SortHeader>[0]['column'] }) => (
                    <SortHeader label="Ordner" column={column} />
                ),
                cell: ({ getValue }: { getValue: () => unknown }) => (
                    <span className="block truncate text-muted-foreground" title={String(getValue())}>
                        {String(getValue())}
                    </span>
                ),
            },
            {
                id: 'created_at',
                accessorFn: (file: WorkspaceFile) => file.created_at,
                header: ({ column }: { column: Parameters<typeof SortHeader>[0]['column'] }) => (
                    <SortHeader label="Hochgeladen" column={column} />
                ),
                cell: ({ row }: { row: { original: WorkspaceFile } }) => (
                    <span className="whitespace-nowrap text-muted-foreground">
                        {new Date(row.original.created_at).toLocaleDateString('de-AT')}
                    </span>
                ),
            },
            {
                id: 'usages',
                accessorFn: (file: WorkspaceFile) => file.usages.length,
                header: ({ column }: { column: Parameters<typeof SortHeader>[0]['column'] }) => (
                    <SortHeader label="Verwendung" column={column} />
                ),
                cell: ({ row }: { row: { original: WorkspaceFile } }) =>
                    row.original.usages.length ? (
                        <button
                            type="button"
                            className="text-sm text-muted-foreground underline-offset-2 hover:underline"
                            onClick={() => onShowUsage(row.original)}
                        >
                            {row.original.usages.length === 1
                                ? '1 Dokument'
                                : `${row.original.usages.length} Dokumente`}
                        </button>
                    ) : (
                        <span className="text-muted-foreground">–</span>
                    ),
            },
        ],
        [canEdit, folders, onShowUsage, workspace],
    );
    const table = useTable({
        features: dataGridFeatures,
        data: files,
        columns,
        getRowId: (file) => String(file.id),
        manualPagination: true,
        state: { sorting },
        onSortingChange: setSorting,
    });
    async function copyLink(file: WorkspaceFile) {
        try {
            await navigator.clipboard.writeText(
                new URL(download.url({ workspace, workspaceFile: file.id }), window.location.origin).href,
            );
        } catch {
            onError('Der Dateilink konnte nicht kopiert werden.');
        }
    }
    return (
        <ContextMenu>
            <ContextMenuTrigger
                render={
                    <div
                        className="mt-4"
                        onContextMenuCapture={(event) => {
                            const row =
                                event.target instanceof Element
                                    ? event.target.closest<HTMLTableRowElement>('tr[data-row-id]')
                                    : null;
                            const id = row?.dataset.rowId;
                            if (!id || !files.some((file) => String(file.id) === id)) {
                                event.stopPropagation();
                                return;
                            }
                            setContextFileId(Number(id));
                        }}
                    />
                }
            >
                <DataGrid
                    table={table}
                    recordCount={files.length}
                    tableClassNames={{
                        headerRow: '[&>th]:border-neutral-300 dark:[&>th]:border-border',
                        bodyRow: '[&>td]:border-neutral-300 dark:[&>td]:border-border',
                    }}
                >
                    <DataGridTable />
                </DataGrid>
            </ContextMenuTrigger>
            {contextFile && (
                <ContextMenuContent>
                    <ContextMenuItem render={<a href={download.url({ workspace, workspaceFile: contextFile.id })} />}>
                        <Download /> Herunterladen
                    </ContextMenuItem>
                    <ContextMenuItem onClick={() => void copyLink(contextFile)}>
                        <Link2 /> Link kopieren
                    </ContextMenuItem>
                    {contextFile.usages.length > 0 && (
                        <ContextMenuItem onClick={() => window.setTimeout(() => onShowUsage(contextFile), 0)}>
                            <FileText /> Verwendung anzeigen
                        </ContextMenuItem>
                    )}
                    {canEdit && (
                        <>
                            <ContextMenuSub>
                                <ContextMenuSubTrigger>
                                    <FolderInput className="mr-2" /> Verschieben nach
                                </ContextMenuSubTrigger>
                                <ContextMenuSubContent>
                                    <ContextMenuItem
                                        disabled={contextFile.folder_id === null}
                                        onClick={() => onMove(contextFile, null)}
                                    >
                                        <Folder /> Unsortiert
                                    </ContextMenuItem>
                                    {folders.map((folder) => (
                                        <ContextMenuItem
                                            key={folder.id}
                                            disabled={contextFile.folder_id === folder.id}
                                            onClick={() => onMove(contextFile, folder.id)}
                                        >
                                            <Folder /> {folderPath(folders, folder.id)}
                                        </ContextMenuItem>
                                    ))}
                                </ContextMenuSubContent>
                            </ContextMenuSub>
                            <ContextMenuSeparator />
                            <ContextMenuItem
                                variant="destructive"
                                disabled={contextFile.usages.length > 0}
                                onClick={() => window.setTimeout(() => onDelete(contextFile), 0)}
                            >
                                <Trash2 /> Löschen
                            </ContextMenuItem>
                        </>
                    )}
                </ContextMenuContent>
            )}
        </ContextMenu>
    );
}

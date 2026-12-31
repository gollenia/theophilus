import { type SortingState, useTable } from '@tanstack/react-table';
import {
    ArrowDown,
    ArrowUp,
    ArrowUpDown,
    Download,
    FileText,
    Folder,
    FolderInput,
    Link2,
    Pencil,
    Trash2,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { WorkspaceFileIcon } from '@/components/files/WorkspaceFileIcon';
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
import { useFormatters } from '@/i18n';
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
    onRename,
    onDelete,
    onShowUsage,
    onError,
}: {
    files: WorkspaceFile[];
    folders: MediaFolder[];
    workspace: { slug: string };
    canEdit: boolean;
    onMove: (file: WorkspaceFile, folderId: number | null) => void;
    onRename: (file: WorkspaceFile) => void;
    onDelete: (file: WorkspaceFile) => void;
    onShowUsage: (file: WorkspaceFile) => void;
    onError: (message: string) => void;
}) {
    const { t: tLib } = useTranslation(['library', 'navigation']);

    const { region, fileSize } = useFormatters();
    const [sorting, setSorting] = useState<SortingState>([{ id: 'created_at', desc: true }]);
    const [contextFileId, setContextFileId] = useState<number | null>(null);
    const contextFile = files.find((file) => file.id === contextFileId);
    const columns = useMemo(
        () => [
            {
                id: 'name',
                accessorFn: (file: WorkspaceFile) => file.original_name,
                header: ({ column }: { column: Parameters<typeof SortHeader>[0]['column'] }) => (
                    <SortHeader label={tLib('name')} column={column} />
                ),
                cell: ({ row }: { row: { original: WorkspaceFile } }) => {
                    const file = row.original;
                    return (
                        <div className="flex min-w-0 items-center gap-2">
                            <WorkspaceFileIcon name={file.original_name} />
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
                    <SortHeader label={tLib('type')} column={column} />
                ),
                cell: ({ getValue }: { getValue: () => unknown }) => (
                    <span className="text-muted-foreground">{String(getValue()) || '–'}</span>
                ),
            },
            {
                id: 'size',
                accessorFn: (file: WorkspaceFile) => Number(file.size),
                header: ({ column }: { column: Parameters<typeof SortHeader>[0]['column'] }) => (
                    <SortHeader label={tLib('size')} column={column} />
                ),
                cell: ({ row }: { row: { original: WorkspaceFile } }) => (
                    <span className="whitespace-nowrap text-muted-foreground">{fileSize(row.original.size)}</span>
                ),
            },
            {
                id: 'folder',
                accessorFn: (file: WorkspaceFile) => folderPath(folders, file.folder_id),
                header: ({ column }: { column: Parameters<typeof SortHeader>[0]['column'] }) => (
                    <SortHeader label={tLib('folder')} column={column} />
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
                    <SortHeader label={tLib('uploaded')} column={column} />
                ),
                cell: ({ row }: { row: { original: WorkspaceFile } }) => (
                    <span className="whitespace-nowrap text-muted-foreground">
                        {new Date(row.original.created_at).toLocaleDateString(region)}
                    </span>
                ),
            },
            {
                id: 'usages',
                accessorFn: (file: WorkspaceFile) => file.usages.length,
                header: ({ column }: { column: Parameters<typeof SortHeader>[0]['column'] }) => (
                    <SortHeader label={tLib('usage')} column={column} />
                ),
                cell: ({ row }: { row: { original: WorkspaceFile } }) =>
                    row.original.usages.length ? (
                        <button
                            type="button"
                            className="text-sm text-muted-foreground underline-offset-2 hover:underline"
                            onClick={() => onShowUsage(row.original)}
                        >
                            {tLib('documents', { count: row.original.usages.length })}
                        </button>
                    ) : (
                        <span className="text-muted-foreground">–</span>
                    ),
            },
        ],
        [canEdit, folders, onShowUsage, workspace, region, fileSize, tLib],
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
            onError(tLib('copyError'));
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
                        <Download /> {tLib('download')}
                    </ContextMenuItem>
                    <ContextMenuItem onClick={() => void copyLink(contextFile)}>
                        <Link2 /> {tLib('copyLink')}
                    </ContextMenuItem>
                    {contextFile.usages.length > 0 && (
                        <ContextMenuItem onClick={() => window.setTimeout(() => onShowUsage(contextFile), 0)}>
                            <FileText /> {tLib('showUsage')}
                        </ContextMenuItem>
                    )}
                    {canEdit && (
                        <>
                            <ContextMenuItem onClick={() => window.setTimeout(() => onRename(contextFile), 0)}>
                                <Pencil /> {tLib('navigation:actions.rename')}
                            </ContextMenuItem>
                            <ContextMenuSub>
                                <ContextMenuSubTrigger>
                                    <FolderInput className="mr-2" /> {tLib('moveTo')}
                                </ContextMenuSubTrigger>
                                <ContextMenuSubContent>
                                    <ContextMenuItem
                                        disabled={contextFile.folder_id === null}
                                        onClick={() => onMove(contextFile, null)}
                                    >
                                        <Folder /> {tLib('unsorted')}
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
                                <Trash2 /> {tLib('delete')}
                            </ContextMenuItem>
                        </>
                    )}
                </ContextMenuContent>
            )}
        </ContextMenu>
    );
}

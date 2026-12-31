import { Ellipsis, FileText, FolderInput, Maximize2, Pencil, Trash2 } from 'lucide-react';
import { type DragEvent, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { folderPath, type MediaFolder } from '@/components/media/FolderTree';
import { MediaAssetTableCells } from '@/components/media/MediaAssetTableCells';
import { MediaMovePopover } from '@/components/media/MediaMovePopover';
import { Button } from '@/components/ui/button';
import {
    ContextMenu,
    ContextMenuContent,
    ContextMenuItem,
    ContextMenuSeparator,
    ContextMenuTrigger,
} from '@/components/ui/context-menu';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Popover } from '@/components/ui/popover';
import type { WorkspaceSummary } from '@/components/workspace/types';
import { preview } from '@/routes/media';

export interface MediaAsset {
    kind: 'asset' | 'cover';
    id: number;
    name: string;
    mime_type: string | null;
    size: number | null;
    created_at: string;
    usages: { id: number; title: string; deleted: boolean }[];
    folder_id: number | null;
}

function MenuItems({
    type,
    asset,
    canEdit,
    onOpen,
    onMove,
    onUsage,
    onRename,
    onDelete,
}: {
    type: 'context' | 'dropdown';
    asset: MediaAsset;
    canEdit: boolean;
    onOpen: () => void;
    onMove: () => void;
    onUsage: () => void;
    onRename: () => void;
    onDelete: () => void;
}) {
    const { t: tLib } = useTranslation(['library', 'navigation']);

    const Item = type === 'context' ? ContextMenuItem : DropdownMenuItem;
    const Separator = type === 'context' ? ContextMenuSeparator : DropdownMenuSeparator;
    return (
        <>
            <Item onClick={onOpen}>
                <Maximize2 /> {tLib('open')}
            </Item>
            {canEdit && (
                <Item onClick={onRename}>
                    <Pencil /> {tLib('navigation:actions.rename')}
                </Item>
            )}
            {canEdit && (
                <Item onClick={onMove}>
                    <FolderInput /> {tLib('move')}
                </Item>
            )}
            <Item disabled={asset.usages.length === 0} onClick={onUsage}>
                <FileText /> {tLib('showUsage')}
            </Item>
            {canEdit && (
                <>
                    <Separator />
                    <Item variant="destructive" disabled={asset.usages.length > 0} onClick={onDelete}>
                        <Trash2 /> {tLib('delete')}
                    </Item>
                </>
            )}
        </>
    );
}

export function MediaAssetCard({
    asset,
    workspace,
    folders,
    showFolder,
    view,
    onOpen,
    onMove,
    onUsage,
    onRename,
    onDelete,
}: {
    asset: MediaAsset;
    workspace: WorkspaceSummary;
    folders: MediaFolder[];
    showFolder: boolean;
    view: 'grid' | 'table';
    onOpen: () => void;
    onMove: (folderId: number | null) => void;
    onUsage: () => void;
    onRename: () => void;
    onDelete: () => void;
}) {
    const { t: tLib } = useTranslation('library');
    const anchor = useRef<HTMLElement>(null);
    const [moveOpen, setMoveOpen] = useState(false);
    const [dragging, setDragging] = useState(false);
    const canEdit = workspace.role !== 'viewer';
    const actions = {
        asset,
        canEdit,
        onOpen: () => window.setTimeout(onOpen, 0),
        onMove: () => window.setTimeout(() => setMoveOpen(true), 0),
        onUsage: () => window.setTimeout(onUsage, 0),
        onRename: () => window.setTimeout(onRename, 0),
        onDelete: () => window.setTimeout(onDelete, 0),
    };
    const onDragStart = (event: DragEvent<HTMLElement>) => {
        const rect = event.currentTarget.getBoundingClientRect();
        event.dataTransfer.effectAllowed = 'move';
        event.dataTransfer.setData('application/x-media-item', JSON.stringify({ kind: 'asset', id: asset.id }));
        event.dataTransfer.setDragImage(event.currentTarget, event.clientX - rect.left, event.clientY - rect.top);
        requestAnimationFrame(() => setDragging(true));
    };
    const actionsButton = (
        <DropdownMenu>
            <DropdownMenuTrigger
                render={
                    <Button
                        type="button"
                        size="icon-sm"
                        variant={view === 'grid' ? 'secondary' : 'ghost'}
                        aria-label={tLib('actionsFor', { name: asset.name })}
                        className={
                            view === 'grid'
                                ? 'absolute top-2 right-2 opacity-100 shadow-sm [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:opacity-100 [@media(hover:hover)]:focus-visible:opacity-100 [@media(hover:hover)]:data-[popup-open]:opacity-100'
                                : ''
                        }
                    />
                }
            >
                <Ellipsis />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
                <MenuItems type="dropdown" {...actions} />
            </DropdownMenuContent>
        </DropdownMenu>
    );
    const image = (
        <img
            src={preview.url({ workspace, mediaAsset: asset.id }, { query: { size: 'thumb' } })}
            alt=""
            loading="lazy"
            draggable={false}
            className={
                view === 'grid'
                    ? 'aspect-video w-full object-cover transition-transform hover:scale-105'
                    : 'size-10 shrink-0 rounded object-cover'
            }
        />
    );
    return (
        <Popover open={moveOpen} onOpenChange={setMoveOpen}>
            <ContextMenu>
                <ContextMenuTrigger
                    render={
                        view === 'grid' ? (
                            <li
                                ref={(element) => {
                                    anchor.current = element;
                                }}
                                className={`group relative min-w-0 overflow-hidden rounded-lg border border-neutral-300 bg-card dark:border-neutral-700 ${canEdit ? 'cursor-grab active:cursor-grabbing' : ''} ${dragging ? 'opacity-40' : ''}`}
                                draggable={canEdit}
                                onDragStart={onDragStart}
                                onDragEnd={() => setDragging(false)}
                            >
                                <button
                                    type="button"
                                    onClick={onOpen}
                                    draggable={false}
                                    className="block w-full overflow-hidden bg-muted"
                                    aria-label={tLib('openNamed', { name: asset.name })}
                                >
                                    {image}
                                </button>
                                {actionsButton}
                                <div className="space-y-1 p-3">
                                    <p className="truncate text-sm font-medium" title={asset.name}>
                                        {asset.name}
                                    </p>
                                    {showFolder && (
                                        <p className="truncate text-xs text-muted-foreground">
                                            {folderPath(folders, asset.folder_id)}
                                        </p>
                                    )}
                                    {asset.usages.length > 0 && (
                                        <button
                                            type="button"
                                            className="text-left text-xs text-muted-foreground underline-offset-2 hover:underline"
                                            onClick={onUsage}
                                        >
                                            {tLib('usage', { count: asset.usages.length })}
                                        </button>
                                    )}
                                </div>
                            </li>
                        ) : (
                            <tr
                                ref={(element) => {
                                    anchor.current = element;
                                }}
                                className={`border-t border-neutral-300 hover:bg-muted/50 dark:border-neutral-700 ${canEdit ? 'cursor-grab active:cursor-grabbing' : ''} ${dragging ? 'opacity-40' : ''}`}
                                draggable={canEdit}
                                onDragStart={onDragStart}
                                onDragEnd={() => setDragging(false)}
                            >
                                <MediaAssetTableCells
                                    asset={asset}
                                    folders={folders}
                                    image={image}
                                    actions={actionsButton}
                                    onOpen={onOpen}
                                    onUsage={onUsage}
                                />
                            </tr>
                        )
                    }
                />
                <ContextMenuContent>
                    <MenuItems type="context" {...actions} />
                </ContextMenuContent>
            </ContextMenu>
            {moveOpen && (
                <MediaMovePopover
                    folders={folders}
                    currentFolder={asset.folder_id}
                    anchor={anchor}
                    onMove={(folderId) => {
                        setMoveOpen(false);
                        onMove(folderId);
                    }}
                />
            )}
        </Popover>
    );
}

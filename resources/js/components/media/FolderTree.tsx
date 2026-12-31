import i18n from 'i18next';
import {
    Archive,
    ArchiveRestore,
    ChevronDown,
    ChevronRight,
    CirclePile,
    FolderInput,
    FolderPlus,
    GalleryVerticalEnd,
    Pencil,
    Trash2,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
    ContextMenu,
    ContextMenuContent,
    ContextMenuItem,
    ContextMenuSub,
    ContextMenuSubContent,
    ContextMenuSubTrigger,
    ContextMenuTrigger,
} from '@/components/ui/context-menu';
import type { TreeNodeNested, TreeNodeRenderProps } from '@/components/ui/tree/lib/treeTypes';
import { TreeView } from '@/components/ui/tree/TreeView';

export type MediaFolder = { id: number; name: string; parent_id: number | null };
export type FolderSelection = 'all' | 'unfiled' | number;
export function folderFromUrl(url: string): FolderSelection {
    const value = new URL(url, 'http://localhost').searchParams.get('folder');
    if (value === 'unfiled') return 'unfiled';
    if (value && /^[1-9]\d*$/.test(value) && Number.isSafeInteger(Number(value))) return Number(value);
    return 'all';
}
export function folderPath(folders: MediaFolder[], folderId: number | null): string {
    if (folderId === null) return i18n.t('library:unsorted');
    const parts: string[] = [];
    const seen = new Set<number>();
    let current: number | null = folderId;
    while (current !== null && !seen.has(current)) {
        seen.add(current);
        const folder = folders.find((item) => item.id === current);
        if (!folder) break;
        parts.unshift(folder.name);
        current = folder.parent_id;
    }
    return parts.join(' / ') || i18n.t('library:unsorted');
}
type Node = { name: string; selection: FolderSelection; folder?: MediaFolder };
type Props = {
    folders: MediaFolder[];
    selected: FolderSelection | null;
    onSelect: (id: FolderSelection) => void;
    editable?: boolean;
    onDropItem?: (kind: 'asset' | 'folder', id: number, folderId: number | null) => void;
    onFolderAction?: (action: 'create' | 'rename' | 'delete', folder: MediaFolder) => void;
    indentationOffset?: number;
    allLabel?: string;
    ariaLabel?: string;
    dragType?: string;
};

export function FolderTree({
    folders,
    selected,
    onSelect,
    editable = false,
    onDropItem,
    onFolderAction,
    indentationOffset = 0,
    allLabel: customAllLabel,
    ariaLabel: customAriaLabel,
    dragType = 'application/x-media-item',
}: Props) {
    const { t } = useTranslation('navigation');
    const allLabel = customAllLabel ?? t('folders.allMedia');
    const ariaLabel = customAriaLabel ?? t('folders.media');
    const [expanded, setExpanded] = useState<string[]>([]);
    const [dragTarget, setDragTarget] = useState<string | null>(null);

    useEffect(() => {
        const clearTarget = () => setDragTarget(null);
        window.addEventListener('dragend', clearTarget);
        window.addEventListener('drop', clearTarget);
        return () => {
            window.removeEventListener('dragend', clearTarget);
            window.removeEventListener('drop', clearTarget);
        };
    }, []);
    const items = useMemo<TreeNodeNested<Node>[]>(() => {
        function children(parent: number | null): TreeNodeNested<Node>[] {
            return folders
                .filter((folder) => folder.parent_id === parent)
                .map((folder) => ({
                    id: `folder-${folder.id}`,
                    data: { name: folder.name, selection: folder.id, folder },
                    isGroup: true,
                    children: children(folder.id),
                }));
        }
        return [
            { id: 'all', data: { name: allLabel, selection: 'all' } },
            ...children(null),
            { id: 'unfiled', data: { name: t('folders.unsorted'), selection: 'unfiled' } },
        ];
    }, [folders, allLabel, t]);

    useEffect(() => {
        if (typeof selected !== 'number') return;
        const path: string[] = [];
        let current: number | null = selected;
        while (current !== null && !path.includes(`folder-${current}`)) {
            path.push(`folder-${current}`);
            current = folders.find((item) => item.id === current)?.parent_id ?? null;
        }
        setExpanded((previous) => [...new Set([...previous, ...path])]);
    }, [selected, folders]);

    function drop(event: React.DragEvent, folderId: number | null) {
        if (!event.dataTransfer.types.includes(dragType)) return;
        event.preventDefault();
        event.stopPropagation();
        setDragTarget(null);
        try {
            const item = JSON.parse(event.dataTransfer.getData(dragType)) as {
                kind: 'asset' | 'folder';
                id: number;
            };
            if ((item.kind === 'asset' || item.kind === 'folder') && Number.isInteger(item.id))
                onDropItem?.(item.kind, item.id, folderId);
        } catch {
            /* Ignore unrelated drag data. */
        }
    }

    function renderNode({
        node,
        isExpanded,
        isSelected,
        isFocused,
        depth,
        hasChildren,
        toggle,
        select,
    }: TreeNodeRenderProps<Node>) {
        const folder = node.data.folder;
        const target = folder?.id ?? null;
        const canReceive = editable && (folder !== undefined || node.data.selection === 'unfiled');
        const Icon = folder ? Archive : node.data.selection === 'all' ? GalleryVerticalEnd : CirclePile;
        const row = (
            <fieldset
                aria-label={node.data.name}
                className={`group flex min-w-0 items-center gap-1.5 rounded-md border-0 px-2 py-1 text-sm select-none mobile-nav:text-base mobile-nav:py-0.5 hover:bg-accent/50 ${isSelected ? 'bg-accent text-accent-foreground' : ''} ${isFocused && !isSelected ? 'ring-1 ring-ring' : ''} ${dragTarget === node.id ? 'bg-accent ring-1 ring-neutral-300 dark:ring-neutral-600' : ''}`}
                style={{ paddingLeft: depth * 20 + 8 + indentationOffset }}
                onDragOver={
                    canReceive
                        ? (event) => {
                              if (!event.dataTransfer.types.includes(dragType)) return;
                              event.preventDefault();
                              event.stopPropagation();
                              event.dataTransfer.dropEffect = 'move';
                              setDragTarget(node.id);
                          }
                        : undefined
                }
                onDragLeave={
                    canReceive
                        ? (event) => {
                              if (
                                  event.relatedTarget instanceof globalThis.Node &&
                                  event.currentTarget.contains(event.relatedTarget)
                              )
                                  return;
                              setDragTarget((current) => (current === node.id ? null : current));
                          }
                        : undefined
                }
                onDrop={canReceive ? (event) => drop(event, target) : undefined}
            >
                <button
                    type="button"
                    className="flex size-4 shrink-0 items-center justify-center"
                    tabIndex={hasChildren ? 0 : -1}
                    aria-label={t(isExpanded ? 'folders.collapse' : 'folders.expand', { name: node.data.name })}
                    onKeyDown={(event) => {
                        if (event.key === 'Enter' || event.key === ' ') event.stopPropagation();
                    }}
                    onClick={(event) => {
                        event.stopPropagation();
                        if (hasChildren) toggle();
                    }}
                >
                    {hasChildren &&
                        (isExpanded ? (
                            <ChevronDown className="size-3.5 text-muted-foreground" />
                        ) : (
                            <ChevronRight className="size-3.5 text-muted-foreground" />
                        ))}
                </button>
                <button
                    type="button"
                    className="flex min-w-0 flex-1 items-center gap-1.5 text-left"
                    draggable={editable && !!folder}
                    onKeyDown={(event) => {
                        if (event.key === 'Enter' || event.key === ' ') event.stopPropagation();
                    }}
                    onDragStart={(event) => {
                        if (!folder) return;
                        event.stopPropagation();
                        event.dataTransfer.setData(dragType, JSON.stringify({ kind: 'folder', id: folder.id }));
                    }}
                    onClick={(event) => select(event)}
                >
                    <Icon aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
                    <span className="min-w-0 flex-1 truncate">{node.data.name}</span>
                </button>
            </fieldset>
        );
        if (!folder || !editable || !onFolderAction) return row;
        return (
            <ContextMenu>
                <ContextMenuTrigger render={row} />
                <ContextMenuContent>
                    <ContextMenuItem
                        onClick={() => {
                            setExpanded((current) => (current.includes(node.id) ? current : [...current, node.id]));
                            onFolderAction('create', folder);
                        }}
                    >
                        <FolderPlus aria-hidden="true" /> {t('folders.subfolder')}
                    </ContextMenuItem>
                    <ContextMenuItem onClick={() => onFolderAction('rename', folder)}>
                        <Pencil aria-hidden="true" /> {t('actions.rename')}
                    </ContextMenuItem>
                    <ContextMenuSub>
                        <ContextMenuSubTrigger>
                            <FolderInput aria-hidden="true" className="mr-2" /> {t('folders.moveTo')}
                        </ContextMenuSubTrigger>
                        <ContextMenuSubContent>
                            <ContextMenuItem onClick={() => onDropItem?.('folder', folder.id, null)}>
                                <ArchiveRestore aria-hidden="true" /> {t('folders.root')}
                            </ContextMenuItem>
                            {folders
                                .filter((item) => item.id !== folder.id)
                                .map((item) => (
                                    <ContextMenuItem
                                        key={item.id}
                                        onClick={() => onDropItem?.('folder', folder.id, item.id)}
                                    >
                                        <Archive aria-hidden="true" /> {folderPath(folders, item.id)}
                                    </ContextMenuItem>
                                ))}
                        </ContextMenuSubContent>
                    </ContextMenuSub>
                    <ContextMenuItem variant="destructive" onClick={() => onFolderAction('delete', folder)}>
                        <Trash2 aria-hidden="true" /> {t('folders.delete')}
                    </ContextMenuItem>
                </ContextMenuContent>
            </ContextMenu>
        );
    }

    return (
        <TreeView
            aria-label={ariaLabel}
            showGuideLines={false}
            className="space-y-0.5"
            items={items}
            indentationWidth={20}
            expandedIds={expanded}
            onExpandedIdsChange={setExpanded}
            selectedIds={selected === null ? [] : [typeof selected === 'number' ? `folder-${selected}` : selected]}
            onSelectedIdsChange={(ids) => {
                const item = ids[0];
                if (!item) return;
                onSelect(item.startsWith('folder-') ? Number(item.slice(7)) : (item as 'all' | 'unfiled'));
            }}
            selectionMode="single"
            renderNode={renderNode}
        />
    );
}

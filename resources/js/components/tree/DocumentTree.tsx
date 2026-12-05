import { router } from '@inertiajs/react';
import { ChevronsUpDown } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import type { TreeNodeNested } from '@/components/ui/tree/lib/treeTypes';
import { flattenTree, getDescendantIds, moveTreeNode } from '@/components/ui/tree/lib/treeUtils';
import { TreeView } from '@/components/ui/tree/TreeView';
import { findNavigationPath } from '@/components/workspace/navigationPath';
import type { ArticleTreeItem, WorkspaceSummary } from '@/components/workspace/types';
import { toArticleTreeNodes, toArticleTreePositions } from '@/lib/articleTree';
import { update as articleTreeUpdate } from '@/routes/articles/tree';
import TreeNode from './TreeNode';
import { expandNavigationPath, readExpandedTree } from './treeExpansion';

const SHARED_DND_GROUP = 'cross-tree';
const INDENT_WIDTH = 20;

interface DocumentTreeProps {
    workspace: WorkspaceSummary;
    articles: ArticleTreeItem[];
    activeArticleId?: number;
    activeCollectionId?: number;
    onCreateChild: (article: ArticleTreeItem) => void;
    onCreateChildCollection: (article: ArticleTreeItem) => void;
}

export function DocumentTree({
    workspace,
    articles,
    activeArticleId,
    activeCollectionId,
    onCreateChild,
    onCreateChildCollection,
}: DocumentTreeProps) {
    const treeNodes = useMemo(() => toArticleTreeNodes(articles), [articles]);
    const storageKey = `document-tree-expanded:${workspace.id}`;
    const path =
        (activeArticleId && findNavigationPath(articles, 'article', activeArticleId)) ||
        (activeCollectionId && findNavigationPath(articles, 'collection', activeCollectionId)) ||
        [];
    const activePathIds = path.filter((node) => node.children.length > 0).map((node) => String(node.id));
    const activePathKey = activePathIds.join(',');
    const selectedId = path.at(-1)?.id;
    const [expandedIds, setExpandedIds] = useState<string[]>(() => {
        try {
            return expandNavigationPath(readExpandedTree(window.localStorage, storageKey), path);
        } catch {
            return expandNavigationPath([], path);
        }
    });
    function updateExpandedIds(ids: string[]) {
        setExpandedIds(ids);
        try {
            window.localStorage.setItem(storageKey, JSON.stringify(ids));
        } catch {
            /* Keep the expansion state for this visit. */
        }
    }
    const [items, setItems] = useState(treeNodes);
    const [movingItem, setMovingItem] = useState<ArticleTreeItem | null>(null);
    const [moveParentId, setMoveParentId] = useState('root');
    const [destinationOpen, setDestinationOpen] = useState(false);
    const [moveError, setMoveError] = useState('');
    const itemsRef = useRef(items);

    itemsRef.current = items;

    const flatItems = flattenTree(items);
    const movingNode = movingItem ? flatItems.find((item) => item.id === String(movingItem.id)) : undefined;
    const excludedIds = movingNode
        ? new Set([movingNode.id, ...getDescendantIds(flatItems, movingNode.id)])
        : new Set<string>();
    const destinations = flatItems.filter((item) => item.data.type === 'article' && !excludedIds.has(item.id));
    const nodesById = new Map(flatItems.map((item) => [item.id, item]));
    const destinationOptions = movingItem
        ? [
              { id: 'root', label: 'Oberste Ebene' },
              ...destinations.map((item) => {
                  const names = [item.data.title];
                  let parentId = item.parentId;
                  while (parentId !== null) {
                      const parent = nodesById.get(parentId);
                      if (!parent) break;
                      names.unshift(parent.data.title);
                      parentId = parent.parentId;
                  }
                  return { id: item.id, label: names.join(' / ') };
              }),
          ]
        : [];

    function moveItem() {
        if (!movingNode) return;
        const parentId = moveParentId === 'root' ? null : moveParentId;
        if (
            parentId === movingNode.parentId ||
            (parentId !== null && !destinations.some((item) => item.id === parentId))
        ) {
            setMovingItem(null);
            return;
        }
        const nextItems = moveTreeNode(flatItems, movingNode.id, parentId);
        if (!nextItems) return;
        itemsRef.current = nextItems;
        setItems(nextItems);
        if (parentId !== null) updateExpandedIds([...new Set([...expandedIds, parentId])]);
        setMovingItem(null);
        persistTree(nextItems, workspace, setMoveError);
    }

    useEffect(() => {
        itemsRef.current = treeNodes;
        setItems(treeNodes);
    }, [treeNodes]);

    // biome-ignore lint/correctness/useExhaustiveDependencies: Reopen the active path when navigating between sibling items.
    useEffect(() => {
        if (!activePathKey) return;
        setExpandedIds((current) => {
            const next = [...new Set([...current, ...activePathKey.split(',')])];
            if (next.length === current.length) return current;
            try {
                window.localStorage.setItem(storageKey, JSON.stringify(next));
            } catch {
                /* Keep the expansion state for this visit. */
            }
            return next;
        });
    }, [activePathKey, activeArticleId, activeCollectionId, storageKey]);

    if (articles.length === 0) {
        return <p className="px-2.5 py-1.5 text-sm text-muted-foreground">Noch keine Dokumente</p>;
    }

    const canEdit = workspace.role === 'owner' || workspace.role === 'editor';

    return (
        <>
            <TreeView
                aria-label="Dokumente"
                showGuideLines={false}
                className="space-y-0.5"
                renderDragOverlay={(props) => <TreeNode {...props} workspace={workspace} />}
                draggable={canEdit}
                droppable={canEdit}
                dndGroup={SHARED_DND_GROUP}
                items={items}
                expandedIds={expandedIds}
                onExpandedIdsChange={updateExpandedIds}
                selectedIds={selectedId === undefined ? [] : [String(selectedId)]}
                indentationWidth={INDENT_WIDTH}
                onDragEnd={(event) => {
                    if (event.position === 'inside') updateExpandedIds([...new Set([...expandedIds, event.target.id])]);
                    persistTree(itemsRef.current, workspace, setMoveError);
                }}
                onItemsChange={(nextItems) => {
                    itemsRef.current = nextItems;
                    setItems(nextItems);
                }}
                renderNode={(props) => (
                    <TreeNode
                        {...props}
                        onCreateChild={onCreateChild}
                        onCreateChildCollection={onCreateChildCollection}
                        onMove={
                            canEdit
                                ? (item) => {
                                      const selected = flatItems.find((node) => node.id === String(item.id));
                                      setMoveParentId(selected?.parentId ?? 'root');
                                      setDestinationOpen(false);
                                      setMovingItem(item);
                                  }
                                : undefined
                        }
                        workspace={workspace}
                    />
                )}
                selectionMode="single"
            />
            <Dialog
                open={movingItem !== null}
                onOpenChange={(open) => {
                    if (!open) {
                        setMovingItem(null);
                        setDestinationOpen(false);
                    }
                }}
            >
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>„{movingItem?.title}“ verschieben</DialogTitle>
                        <DialogDescription>
                            Wähle die neue übergeordnete Seite oder die oberste Ebene. Unterseiten werden mitverschoben.
                        </DialogDescription>
                    </DialogHeader>
                    <span id="document-move-parent-label" className="text-sm font-medium">
                        Ziel
                    </span>
                    <Popover open={destinationOpen} onOpenChange={setDestinationOpen}>
                        <PopoverTrigger
                            render={
                                <Button
                                    type="button"
                                    variant="outline"
                                    role="combobox"
                                    aria-labelledby="document-move-parent-label"
                                    aria-expanded={destinationOpen}
                                    className="w-full justify-between font-normal"
                                >
                                    <span className="min-w-0 truncate">
                                        {destinationOptions.find((item) => item.id === moveParentId)?.label ??
                                            'Ziel auswählen'}
                                    </span>
                                    <ChevronsUpDown className="size-4 text-muted-foreground" />
                                </Button>
                            }
                        />
                        <PopoverContent align="start" className="w-(--anchor-width) gap-0 p-0">
                            <Command>
                                <CommandInput placeholder="Ziel suchen …" aria-label="Ziel suchen" />
                                <CommandList>
                                    <CommandEmpty>Kein Ziel gefunden.</CommandEmpty>
                                    <CommandGroup>
                                        {destinationOptions.map((item) => (
                                            <CommandItem
                                                key={item.id}
                                                value={`${item.label} ${item.id}`}
                                                data-checked={item.id === moveParentId}
                                                onSelect={() => {
                                                    setMoveParentId(item.id);
                                                    setDestinationOpen(false);
                                                }}
                                            >
                                                <span className="min-w-0 truncate">{item.label}</span>
                                            </CommandItem>
                                        ))}
                                    </CommandGroup>
                                </CommandList>
                            </Command>
                        </PopoverContent>
                    </Popover>
                    <DialogFooter>
                        <Button type="button" variant="outline" onClick={() => setMovingItem(null)}>
                            Abbrechen
                        </Button>
                        <Button type="button" onClick={moveItem}>
                            Verschieben
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
            <Dialog
                open={moveError !== ''}
                onOpenChange={(open) => {
                    if (!open) setMoveError('');
                }}
            >
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Verschieben fehlgeschlagen</DialogTitle>
                        <DialogDescription>{moveError}</DialogDescription>
                    </DialogHeader>
                </DialogContent>
            </Dialog>
        </>
    );
}

function persistTree(
    items: TreeNodeNested<ArticleTreeItem>[],
    workspace: WorkspaceSummary,
    setMoveError: (message: string) => void,
) {
    queueMicrotask(() => {
        router.put(
            articleTreeUpdate(workspace),
            { items: toArticleTreePositions(items) },
            {
                onError: () => {
                    setMoveError('Die Änderung konnte nicht gespeichert werden. Der Dokumentbaum wird neu geladen.');
                    router.reload({ only: ['articles'] });
                },
                preserveScroll: true,
                preserveState: true,
            },
        );
    });
}

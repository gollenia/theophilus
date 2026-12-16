import { router } from '@inertiajs/react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { toast } from '@/components/ui/sonner';
import type { TreeNodeNested } from '@/components/ui/tree/lib/treeTypes';
import { flattenTree, getDescendantIds, moveTreeNode } from '@/components/ui/tree/lib/treeUtils';
import { TreeView } from '@/components/ui/tree/TreeView';
import { findNavigationPath } from '@/components/workspace/navigationPath';
import { PagePicker } from '@/components/workspace/PagePicker';
import type { ArticleTreeItem, WorkspaceSummary } from '@/components/workspace/types';
import { documentTreePath, toArticleTreeNodes, toArticleTreePositions } from '@/lib/articleTree';
import { update as articleTreeUpdate } from '@/routes/articles/tree';
import TreeNode from './TreeNode';
import { expandNavigationPath, readExpandedTree } from './treeExpansion';

const SHARED_DND_GROUP = 'cross-tree';
const INDENT_WIDTH = 20;

interface DocumentTreeProps {
    moveArticleRequest: number | null;
    onMoveArticleRequestHandled: () => void;
    workspace: WorkspaceSummary;
    articles: ArticleTreeItem[];
    activeArticleId?: number;
    activeArticleTitle?: string;
    activeCollectionId?: number;
    onCreateChild: (article: ArticleTreeItem) => void;
    onCreateArticle: () => void;
    onCreateChildCollection: (article: ArticleTreeItem) => void;
    onImportChild: (article: ArticleTreeItem) => void;
}

export function DocumentTree({
    moveArticleRequest,
    onMoveArticleRequestHandled,
    workspace,
    articles,
    activeArticleId,
    activeArticleTitle,
    activeCollectionId,
    onCreateChild,
    onCreateArticle,
    onCreateChildCollection,
    onImportChild,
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
    const [moveError, setMoveError] = useState('');
    const itemsRef = useRef(items);

    itemsRef.current = items;

    const flatItems = flattenTree(items);
    useEffect(() => {
        if (moveArticleRequest === null) return;
        const selected = flattenTree(itemsRef.current).find(
            (item) => item.data.type === 'article' && item.data.resource_id === moveArticleRequest,
        );
        if (selected) {
            setMoveParentId(selected.parentId ?? 'root');
            setMovingItem(selected.data);
        }
        onMoveArticleRequestHandled();
    }, [moveArticleRequest, onMoveArticleRequestHandled]);
    const movingNode = movingItem ? flatItems.find((item) => item.id === String(movingItem.id)) : undefined;
    const excludedIds = movingNode
        ? new Set([movingNode.id, ...getDescendantIds(flatItems, movingNode.id)])
        : new Set<string>();
    const destinations = flatItems.filter((item) => item.data.type === 'article' && !excludedIds.has(item.id));
    const nodesById = new Map(flatItems.map((item) => [item.id, item]));
    async function copyPath(item: ArticleTreeItem) {
        const path = documentTreePath(
            itemsRef.current,
            workspace.name,
            String(item.id),
            activeArticleId,
            activeArticleTitle,
        );
        if (!path) {
            toast.error('Der Dokumentpfad konnte nicht ermittelt werden.');
            return;
        }
        try {
            await navigator.clipboard.writeText(path);
            toast.success('Pfad kopiert');
        } catch {
            toast.error('Der Pfad konnte nicht kopiert werden.');
        }
    }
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
                        displayTitle={
                            props.node.data.type === 'article' && props.node.data.resource_id === activeArticleId
                                ? activeArticleTitle
                                : undefined
                        }
                        onCreateChild={onCreateChild}
                        onCreateSibling={(article) => {
                            const selected = flatItems.find((item) => item.id === String(article.id));
                            if (!selected) return;
                            if (selected.parentId === null) {
                                onCreateArticle();
                                return;
                            }
                            const parent = nodesById.get(selected.parentId);
                            if (parent) onCreateChild(parent.data);
                        }}
                        onCreateChildCollection={onCreateChildCollection}
                        onImportChild={onImportChild}
                        onCopyPath={(item) => void copyPath(item)}
                        onMove={
                            canEdit
                                ? (item) => {
                                      const selected = flatItems.find((node) => node.id === String(item.id));
                                      setMoveParentId(selected?.parentId ?? 'root');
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
                    <PagePicker
                        label="Ziel"
                        value={moveParentId}
                        options={destinationOptions.map((item) => ({ value: item.id, label: item.label }))}
                        onChange={setMoveParentId}
                        placeholder="Ziel auswählen"
                        searchPlaceholder="Ziel suchen …"
                    />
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

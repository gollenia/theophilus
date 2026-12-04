import { router } from '@inertiajs/react';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { TreeNodeNested } from '@/components/ui/tree/lib/treeTypes';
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
    const itemsRef = useRef(items);

    itemsRef.current = items;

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

    return (
        <TreeView
            aria-label="Dokumente"
            showGuideLines={false}
            className="space-y-0.5"
            renderDragOverlay={(props) => <TreeNode {...props} workspace={workspace} />}
            draggable
            droppable
            dndGroup={SHARED_DND_GROUP}
            items={items}
            expandedIds={expandedIds}
            onExpandedIdsChange={updateExpandedIds}
            selectedIds={selectedId === undefined ? [] : [String(selectedId)]}
            indentationWidth={INDENT_WIDTH}
            onDragEnd={() => persistTree(itemsRef.current, workspace)}
            onItemsChange={(nextItems) => {
                itemsRef.current = nextItems;
                setItems(nextItems);
            }}
            renderNode={(props) => (
                <TreeNode
                    {...props}
                    onCreateChild={onCreateChild}
                    onCreateChildCollection={onCreateChildCollection}
                    workspace={workspace}
                />
            )}
            selectionMode="single"
        />
    );
}

function persistTree(items: TreeNodeNested<ArticleTreeItem>[], workspace: WorkspaceSummary) {
    queueMicrotask(() => {
        router.put(
            articleTreeUpdate(workspace),
            { items: toArticleTreePositions(items) },
            {
                onError: () => router.reload({ only: ['articles'] }),
                preserveScroll: true,
                preserveState: true,
            },
        );
    });
}

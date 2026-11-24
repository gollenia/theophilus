import { router } from '@inertiajs/react';
import { useEffect, useMemo, useRef, useState } from 'react';

import { TreeView } from '@/components/ui/tree/TreeView';
import type { ArticleTreeItem, WorkspaceSummary } from '@/components/workspace/types';
import { toArticleTreeNodes, toArticleTreePositions } from '@/lib/articleTree';
import type { TreeNodeNested } from '@/components/ui/tree/lib/treeTypes';
import { update as articleTreeUpdate } from '@/routes/articles/tree';
import TreeNode from './TreeNode';


const SHARED_DND_GROUP = "cross-tree";
const INDENT_WIDTH = 20;

interface DocumentTreeProps {
    workspace: WorkspaceSummary;
    articles: ArticleTreeItem[];
    activeArticleId?: number;
    onCreateChild: (article: ArticleTreeItem) => void;
    onCreateChildCollection: (article: ArticleTreeItem) => void;
}

export function DocumentTree({ workspace, articles, activeArticleId, onCreateChild, onCreateChildCollection }: DocumentTreeProps) {
    const treeNodes = useMemo(() => toArticleTreeNodes(articles), [articles]);
    const [items, setItems] = useState(treeNodes);
    const itemsRef = useRef(items);

    itemsRef.current = items;

    useEffect(() => {
        itemsRef.current = treeNodes;
        setItems(treeNodes);
    }, [treeNodes]);

    if (articles.length === 0) {
        return <p className="px-2.5 py-1.5 text-sm text-stone-500">Noch keine Dokumente</p>;
    }

    return (
        <TreeView
            aria-label="Dokumente"
            className="space-y-0.5"
            renderDragOverlay={(props) => <TreeNode {...props} workspace={workspace} />}
            draggable
            droppable
            dndGroup={SHARED_DND_GROUP}
            items={items}
			indentationWidth={INDENT_WIDTH}
            onDragEnd={() => persistTree(itemsRef.current, workspace)}
            onItemsChange={(nextItems) => {
                itemsRef.current = nextItems;
                setItems(nextItems);
            }}
            renderNode={(props) => <TreeNode {...props} onCreateChild={onCreateChild} onCreateChildCollection={onCreateChildCollection} workspace={workspace} />}
            selectionMode="single"
        />
    );
}


function persistTree(
    items: TreeNodeNested<ArticleTreeItem>[],
    workspace: WorkspaceSummary,
) {
    queueMicrotask(() => {
        router.put(articleTreeUpdate(workspace), { items: toArticleTreePositions(items) }, {
            onError: () => router.reload({ only: ['articles'] }),
            preserveScroll: true,
            preserveState: true,
        });
    });
}

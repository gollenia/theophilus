import type { TreeNodeNested } from '@/components/ui/tree/lib/treeTypes';
import type { ArticleTreeItem } from '@/components/workspace/types';

export interface ArticleTreePosition {
    [key: string]: number | null;
    id: number;
    parent_id: number | null;
    position: number;
}

export function toArticleTreeNodes(articles: ArticleTreeItem[]): TreeNodeNested<ArticleTreeItem>[] {
    return articles.map((article) => ({
        id: String(article.id),
        data: article,
        isGroup: article.type === 'article',
        children: toArticleTreeNodes(article.children),
    }));
}

export function toArticleTreePositions(
    items: TreeNodeNested<ArticleTreeItem>[],
    parentId: number | null = null,
): ArticleTreePosition[] {
    return items.flatMap((item, position) => [
        { id: Number(item.id), parent_id: parentId, position },
        ...toArticleTreePositions(item.children ?? [], Number(item.id)),
    ]);
}

export function documentTreePath(
    items: TreeNodeNested<ArticleTreeItem>[],
    workspaceName: string,
    nodeId: string,
    untitled: string,
    activeArticleId?: number,
    activeArticleTitle?: string,
): string | null {
    function find(nodes: TreeNodeNested<ArticleTreeItem>[]): string[] | null {
        for (const node of nodes) {
            const title =
                node.data.type === 'article' && node.data.resource_id === activeArticleId
                    ? (activeArticleTitle ?? node.data.title)
                    : node.data.title;
            const label = title.trim() ? title : untitled;
            if (node.id === nodeId) return [label];
            const child = find(node.children ?? []);
            if (child) return [label, ...child];
        }
        return null;
    }
    const path = find(items);
    return path ? [workspaceName, ...path].join('/') : null;
}

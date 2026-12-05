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

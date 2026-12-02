import type { ArticleTreeItem } from './types';

export function findNavigationPath(
    nodes: ArticleTreeItem[],
    type: ArticleTreeItem['type'],
    id: number,
): ArticleTreeItem[] | null {
    for (const node of nodes) {
        if (node.type === type && node.resource_id === id) return [node];
        const children = findNavigationPath(node.children, type, id);
        if (children) return [node, ...children];
    }
    return null;
}

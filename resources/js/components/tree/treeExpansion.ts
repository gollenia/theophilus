import type { ArticleTreeItem } from '../workspace/types';

export function readExpandedTree(storage: Pick<Storage, 'getItem'>, key: string): string[] {
    try {
        const saved: unknown = JSON.parse(storage.getItem(key) ?? '[]');
        return Array.isArray(saved)
            ? [...new Set(saved.filter((id): id is string => typeof id === 'string' && /^[1-9]\d*$/.test(id)))]
            : [];
    } catch {
        return [];
    }
}

export function expandNavigationPath(expanded: string[], path: ArticleTreeItem[]): string[] {
    const result = new Set(expanded);
    for (const node of path) {
        if (node.children.length) result.add(String(node.id));
    }
    return [...result];
}

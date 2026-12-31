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

export function findSiblingCreationTarget(
    nodes: ArticleTreeItem[],
    articleId?: number,
    collectionId?: number,
): { type: 'article'; parent?: ArticleTreeItem } | { type: 'collection'; id: number } | null {
    if (collectionId) {
        return findNavigationPath(nodes, 'collection', collectionId) ? { type: 'collection', id: collectionId } : null;
    }
    if (!articleId) return { type: 'article' };
    const path = findNavigationPath(nodes, 'article', articleId);
    if (!path) return null;
    const parent = path.at(-2);
    return parent && parent.type !== 'article' ? null : { type: 'article', parent };
}

export function findChildCreationTarget(
    nodes: ArticleTreeItem[],
    articleId?: number,
    collectionId?: number,
): { type: 'article'; parent?: ArticleTreeItem } | { type: 'collection'; id: number } | null {
    if (articleId) {
        const parent = findNavigationPath(nodes, 'article', articleId)?.at(-1);
        return parent ? { type: 'article', parent } : null;
    }
    return findSiblingCreationTarget(nodes, undefined, collectionId);
}
export function articleNavigationProps(
    component: string,
    currentWorkspaceId?: number,
    targetWorkspaceId?: number,
): string[] | undefined {
    if (component !== 'articles/show' || currentWorkspaceId === undefined || currentWorkspaceId !== targetWorkspaceId) {
        return undefined;
    }

    return [
        'article',
        'childArticles',
        'document',
        'propertyInspector',
        'canEditDocument',
        'canEditCoverImage',
        'workspace',
        'templateBinding',
    ];
}

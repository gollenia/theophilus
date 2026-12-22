import type { ArticleTreeItem } from './types';

export function pageSearchPaths(nodes: ArticleTreeItem[], unnamed: string): Map<number, string> {
    const paths = new Map<number, string>();
    function visit(items: ArticleTreeItem[], parents: string[]) {
        for (const item of items) {
            if (item.type === 'article' && parents.length) paths.set(item.resource_id, parents.join(' / '));
            visit(item.children, [...parents, item.title.trim() ? item.title : unnamed]);
        }
    }
    visit(nodes, []);
    return paths;
}

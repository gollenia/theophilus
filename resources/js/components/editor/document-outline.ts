import { NodeApi, type TElement, type TNode, type Value } from 'platejs';

export type OutlineHeading = { id?: string; path: number[]; title: string; depth: number };

export function getDocumentOutline(value: Value): OutlineHeading[] {
    const headings: OutlineHeading[] = [];

    function visit(nodes: TNode[], parent: number[]): void {
        nodes.forEach((node, index) => {
            if (!('children' in node) || !Array.isArray(node.children)) return;
            const element = node as TElement;
            const path = [...parent, index];
            const match = typeof element.type === 'string' ? /^h([1-6])$/.exec(element.type) : null;
            if (match) {
                const title = NodeApi.string(element);
                if (title.trim()) {
                    headings.push({
                        ...(typeof element.id === 'string' && element.id ? { id: element.id } : {}),
                        path,
                        title,
                        depth: Number(match[1]),
                    });
                }
            }
            visit(element.children, path);
        });
    }

    visit(value, []);
    return headings;
}

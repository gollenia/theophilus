import type { Value } from 'platejs';

const omitted = new Set(['audio', 'media_embed', 'video']);

/** Exclude media that has no useful representation in a PDF before it can load. */
export function pdfExportValue(value: Value): Value {
    function filterNode(node: Record<string, unknown>): Record<string, unknown> | null {
        if (typeof node.type === 'string' && omitted.has(node.type)) return null;
        if (!Array.isArray(node.children)) return node;
        const children = node.children
            .filter(
                (child): child is Record<string, unknown> =>
                    !!child && typeof child === 'object' && !Array.isArray(child),
            )
            .map(filterNode)
            .filter((child): child is Record<string, unknown> => child !== null);
        if (!children.length) return null;
        return { ...node, children };
    }
    const result = value.map((node) => filterNode(node as Record<string, unknown>)).filter((node) => node !== null);
    return result as Value;
}

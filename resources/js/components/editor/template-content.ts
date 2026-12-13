import type { Value } from 'platejs';

export function templateHasContent(value: Value): boolean {
    function meaningful(node: unknown): boolean {
        if (!node || typeof node !== 'object') return false;
        const item = node as { text?: unknown; type?: unknown; children?: unknown };
        if (typeof item.text === 'string') return item.text.trim().length > 0;
        if (typeof item.type === 'string' && !['p', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6'].includes(item.type))
            return true;
        return Array.isArray(item.children) && item.children.some(meaningful);
    }
    return value.some(meaningful);
}

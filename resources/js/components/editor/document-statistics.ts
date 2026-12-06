import type { TNode, Value } from 'platejs';

const inlineTypes = new Set(['a', 'link', 'mention', 'block_reference', 'inline_equation']);

export function getDocumentStatistics(value: Value): { wordCount: number; readingMinutes: number } {
    function text(nodes: TNode[]): string {
        return nodes
            .map((node) => {
                if ('text' in node && typeof node.text === 'string') return node.text;
                if (!('children' in node) || !Array.isArray(node.children)) return '';
                const content = text(node.children);
                return typeof node.type === 'string' && inlineTypes.has(node.type) ? content : ` ${content} `;
            })
            .join('');
    }
    const wordCount = (text(value).match(/[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*/gu) ?? []).length;
    return { wordCount, readingMinutes: Math.ceil(wordCount / 200) };
}

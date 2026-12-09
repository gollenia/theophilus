import type { TElement } from 'platejs';

export type TranscriptBlock = { type: 'p' | 'h2' | 'h3' | 'ul'; text: string };
export type TranscriptMode = 'unchanged' | 'smooth' | 'summary' | 'minutes';

export function transcriptTextChunks(text: string, limit = 10000): string[] {
    const chunks: string[] = [];
    let rest = text;
    while (rest.length > limit) {
        let end = rest.lastIndexOf(' ', limit);
        if (end < limit / 2) end = limit;
        if (/[\uD800-\uDBFF]/.test(rest[end - 1])) end--;
        chunks.push(rest.slice(0, end));
        rest = rest.slice(end);
    }
    if (rest) chunks.push(rest);
    return chunks;
}

export function originalTranscriptBlocks(text: string): TranscriptBlock[] {
    return text
        .split(/\n\s*\n/)
        .filter((part) => part.trim() !== '')
        .map((part) => ({ type: 'p', text: part }));
}

export function toEditorBlocks(blocks: TranscriptBlock[]): TElement[] {
    return blocks.map(({ type, text }) => ({
        type: type === 'ul' ? 'p' : type,
        ...(type === 'ul' ? { listStyleType: 'ul', indent: 1 } : {}),
        children: [{ text }],
    }));
}

export type ChordProToken = { start: number; text: string; kind: 'text' | 'chord' | 'directive' | 'comment' };

export function highlightChordPro(source: string): ChordProToken[] {
    const tokens: ChordProToken[] = [];
    const pattern = /^[ \t]*#[^\r\n]*|\[[^[\]\r\n]*\]|\{[^{}\r\n]*\}/gm;
    let lastIndex = 0;
    for (const match of source.matchAll(pattern)) {
        const index = match.index;
        if (index > lastIndex) tokens.push({ start: lastIndex, text: source.slice(lastIndex, index), kind: 'text' });
        const text = match[0];
        tokens.push({
            start: index,
            text,
            kind: text.trimStart().startsWith('#') ? 'comment' : text.startsWith('[') ? 'chord' : 'directive',
        });
        lastIndex = index + text.length;
    }
    if (lastIndex < source.length) tokens.push({ start: lastIndex, text: source.slice(lastIndex), kind: 'text' });
    return tokens;
}

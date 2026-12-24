import { highlightChordPro } from './chordpro-highlight.ts';

export type SourceField = 'chordpro' | 'source' | 'texExpression';

export function highlightSource(
    field: SourceField,
    source: string,
): { start: number; text: string; kind: 'comment' | 'directive' | 'symbol' | 'text' | 'chord' }[] {
    if (field === 'chordpro') return highlightChordPro(source);
    const pattern =
        field === 'source'
            ? /(?<comment>%%[^\n]*)|(?<directive>\b(?:flowchart|graph|sequenceDiagram|classDiagram|stateDiagram(?:-v2)?|erDiagram|gantt|pie|mindmap|timeline|subgraph|end|participant|actor|style|classDef|direction|LR|RL|TB|BT|TD)\b)|"[^"\n]*"|[-=.]+[>ox]/g
            : /(?<comment>%[^\n]*)|(?<directive>\\(?:[a-zA-Z]+|.))|[{}^_$&]/g;
    return Array.from(source.matchAll(pattern), (match) => ({
        start: match.index,
        text: match[0],
        kind: match.groups?.comment ? 'comment' : match.groups?.directive ? 'directive' : 'symbol',
    }));
}

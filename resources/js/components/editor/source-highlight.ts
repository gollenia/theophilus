import { highlightChordPro } from './chordpro-highlight.ts';

export type SourceLanguage = 'chordpro' | 'mermaid' | 'latex' | 'chemistry' | 'units';

export function highlightSource(
    language: SourceLanguage,
    source: string,
): {
    start: number;
    text: string;
    kind: 'comment' | 'directive' | 'symbol' | 'number' | 'unit' | 'element' | 'text' | 'chord';
}[] {
    if (language === 'chordpro') return highlightChordPro(source);
    if (language === 'units' || language === 'chemistry') {
        const pattern =
            language === 'units'
                ? /(?<comment>%[^\n]*)|(?<directive>\\(?:[a-zA-Z]+|.))|(?<number>[+-]?(?:\d+(?:[.,]\d+)?|[.,]\d+)(?:[eE][+-]?\d+)?)|(?<unit>[°µμΩÅa-zA-Z]+)|[{}^_/*·×±=]/g
                : /(?<comment>%[^\n]*)|(?<directive>\\(?:[a-zA-Z]+|.))|(?<element>[A-Z][a-z]?)|(?<number>\d+(?:[.,]\d+)?)|<=>|<->|->|<-|[(){}[\]^_+=·-]/g;
        return Array.from(source.matchAll(pattern), (match) => ({
            start: match.index,
            text: match[0],
            kind: match.groups?.comment
                ? 'comment'
                : match.groups?.directive
                  ? 'directive'
                  : match.groups?.number
                    ? 'number'
                    : match.groups?.element
                      ? 'element'
                      : match.groups?.unit
                        ? 'unit'
                        : 'symbol',
        }));
    }
    const pattern =
        language === 'mermaid'
            ? /(?<comment>%%[^\n]*)|(?<directive>\b(?:flowchart|graph|sequenceDiagram|classDiagram|stateDiagram(?:-v2)?|erDiagram|gantt|pie|mindmap|timeline|subgraph|end|participant|actor|style|classDef|direction|LR|RL|TB|BT|TD)\b)|"[^"\n]*"|[-=.]+[>ox]/g
            : /(?<comment>%[^\n]*)|(?<directive>\\(?:[a-zA-Z]+|.))|[{}^_$&]/g;
    return Array.from(source.matchAll(pattern), (match) => ({
        start: match.index,
        text: match[0],
        kind: match.groups?.comment ? 'comment' : match.groups?.directive ? 'directive' : 'symbol',
    }));
}

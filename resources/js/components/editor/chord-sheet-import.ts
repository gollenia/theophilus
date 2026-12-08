import { ChordProFormatter, ChordsOverWordsParser } from 'chordsheetjs';

const chordToken =
    /^[A-H](?:[#b♯♭])?(?:(?:maj|min|dim|aug|sus|add|omit|alt|no|m|M)|[0-9+#b♯♭°øΔ()-])*(?:\/[A-H](?:[#b♯♭])?)?$/;
const notationToken = /^(?:\||\|\||\|:|:\||:\|:|:\|\||\|\.|\/|x|-|\(\d+x\)|N\.C\.?|N\/C|NC)$/i;

function expandTabs(line: string): string {
    let result = '';
    for (const character of line) {
        result += character === '\t' ? ' '.repeat(8 - (result.length % 8)) : character;
    }
    return result;
}

function normalizeChordLine(line: string): string {
    const unwrapped = line.replace(/\*\*([^*\n]+)\*\*/g, '$1').replace(/__([^_\n]+)__/g, '$1');
    if (unwrapped === line) return line;
    const tokens = unwrapped.trim().split(/\s+/);
    return tokens.every((token) => chordToken.test(token) || notationToken.test(token)) ? unwrapped : line;
}

export function importChordSheet(source: string): string {
    if (!source.trim()) return '';
    const normalized = source
        .replace(/\r\n?/g, '\n')
        .replace(/\u00a0|\u2007|\u202f|&nbsp;|&#0*32;|&#x0*20;/gi, ' ')
        .split('\n')
        .map((line) => expandTabs(normalizeChordLine(line)))
        .join('\n');
    return new ChordProFormatter().format(new ChordsOverWordsParser().parse(normalized));
}

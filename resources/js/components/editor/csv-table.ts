type CsvErrorKey =
    | 'csvEmpty'
    | 'csvColumnLimit'
    | 'csvRowLimit'
    | 'csvAfterQuote'
    | 'csvUnexpectedQuote'
    | 'csvUnclosedQuote'
    | 'csvSizeLimit';
export class CsvError extends Error {
    readonly key: CsvErrorKey;
    constructor(key: CsvErrorKey) {
        super(key);
        this.key = key;
    }
}
export type CsvDelimiter = ',' | ';' | '\t';

export function decodeCsv(buffer: ArrayBuffer): string {
    const bytes = new Uint8Array(buffer);
    if (bytes[0] === 0xff && bytes[1] === 0xfe) return new TextDecoder('utf-16le').decode(buffer);
    if (bytes[0] === 0xfe && bytes[1] === 0xff) return new TextDecoder('utf-16be').decode(buffer);
    try {
        return new TextDecoder('utf-8', { fatal: true }).decode(buffer);
    } catch {
        return new TextDecoder('windows-1252').decode(buffer);
    }
}

function parseCsvRows(text: string, delimiter: CsvDelimiter): string[][] {
    const source = text.replace(/^\uFEFF/, '');
    if (!source) throw new CsvError('csvEmpty');
    const rows: string[][] = [];
    let row: string[] = [];
    let field = '';
    let quoted = false;
    let afterQuote = false;
    let fieldStarted = false;
    let atRowEnd = false;
    const finishField = () => {
        row.push(field);
        if (row.length > 100) throw new CsvError('csvColumnLimit');
        field = '';
        fieldStarted = false;
        afterQuote = false;
    };
    const finishRow = () => {
        finishField();
        rows.push(row);
        if (rows.length > 2000) throw new CsvError('csvRowLimit');
        row = [];
        atRowEnd = true;
    };
    for (let index = 0; index < source.length; index++) {
        const char = source[index];
        if (quoted) {
            if (char === '"') {
                if (source[index + 1] === '"') {
                    field += '"';
                    index++;
                } else {
                    quoted = false;
                    afterQuote = true;
                }
            } else {
                if (char === '\r' && source[index + 1] === '\n') {
                    field += '\n';
                    index++;
                } else {
                    field += char;
                }
            }
            continue;
        }
        if (afterQuote && (char === ' ' || (char === '\t' && delimiter !== '\t'))) continue;
        if (char === delimiter) {
            finishField();
            atRowEnd = false;
        } else if (char === '\r' || char === '\n') {
            if (char === '\r' && source[index + 1] === '\n') index++;
            finishRow();
        } else if (afterQuote) {
            throw new CsvError('csvAfterQuote');
        } else if (char === '"') {
            if (fieldStarted) throw new CsvError('csvUnexpectedQuote');
            quoted = true;
            fieldStarted = true;
            atRowEnd = false;
        } else {
            field += char;
            fieldStarted = true;
            atRowEnd = false;
        }
    }
    if (quoted) throw new CsvError('csvUnclosedQuote');
    if (!atRowEnd) finishRow();
    return rows;
}

export function parseCsv(text: string, delimiter: CsvDelimiter): string[][] {
    const rows = parseCsvRows(text, delimiter);
    const columns = Math.max(...rows.map((item) => item.length));
    if (rows.length > 2000 || columns > 100 || rows.length * columns > 50000) {
        throw new CsvError('csvSizeLimit');
    }
    return rows.map((item) => [...item, ...Array.from({ length: columns - item.length }, () => '')]);
}

export function detectCsvDelimiter(text: string): CsvDelimiter {
    const candidates: CsvDelimiter[] = [';', ',', '\t'];
    let best: CsvDelimiter = ',';
    let bestScore = 0;
    for (const delimiter of candidates) {
        try {
            const rows = parseCsvRows(text, delimiter);
            const counts = new Map<number, number>();
            for (const row of rows) counts.set(row.length, (counts.get(row.length) ?? 0) + 1);
            const score = Math.max(
                0,
                ...[...counts]
                    .filter(([columns]) => columns > 1)
                    .map(([columns, count]) => (count / rows.length) * columns),
            );
            if (score > bestScore) {
                best = delimiter;
                bestScore = score;
            }
        } catch {
            // Another delimiter may be valid for this file.
        }
    }
    return best;
}

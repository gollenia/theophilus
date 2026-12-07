export type HistoricalDate = { year: number; era: 'bce' | 'ce'; approximate: boolean };

export function parseHistoricalDate(value: string | null | undefined): HistoricalDate | null {
    if (!value) return null;
    try {
        const date = JSON.parse(value);
        if (
            !Number.isInteger(date?.year) ||
            date.year < 1 ||
            date.year > 9999 ||
            !['bce', 'ce'].includes(date.era) ||
            typeof date.approximate !== 'boolean'
        )
            return null;
        return date;
    } catch {
        return null;
    }
}

export function formatHistoricalDate(value: string | null | undefined): string {
    const date = parseHistoricalDate(value);
    return date ? `${date.approximate ? 'ca. ' : ''}${date.year} ${date.era === 'bce' ? 'v. Chr.' : 'n. Chr.'}` : '';
}

export function historicalYearDate(date: HistoricalDate): Date {
    const result = new Date(0);
    result.setFullYear(date.era === 'bce' ? 1 - date.year : date.year, 0, 1);
    result.setHours(0, 0, 0, 0);
    return result;
}

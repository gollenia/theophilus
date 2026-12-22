import de from '../../../locales/de/collections.json' with { type: 'json' };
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

export function formatHistoricalDate(
    value: string | null | undefined,
    labels: Pick<typeof de, 'bce' | 'ce'> = de,
    approximate: (date: string) => string = (date) => de.approx.replace('{{date}}', date),
): string {
    const date = parseHistoricalDate(value);
    if (!date) return '';
    const label = `${date.year} ${date.era === 'bce' ? labels.bce : labels.ce}`;
    return date.approximate ? approximate(label) : label;
}

export function historicalYearDate(date: HistoricalDate): Date {
    const result = new Date(0);
    result.setFullYear(date.era === 'bce' ? 1 - date.year : date.year, 0, 1);
    result.setHours(0, 0, 0, 0);
    return result;
}

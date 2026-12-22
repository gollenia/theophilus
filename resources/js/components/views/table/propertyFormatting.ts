import { isValid, parseISO } from 'date-fns';
import de from '../../../locales/de/collections.json' with { type: 'json' };

export function safeWebUrl(value: string | null | undefined): string | null {
    if (!value) return null;
    try {
        const url = new URL(value);
        return url.protocol === 'http:' || url.protocol === 'https:' ? url.href : null;
    } catch {
        return null;
    }
}

export function parseDate(value: string | null): Date | undefined {
    if (!value) return undefined;
    const date = parseISO(value.slice(0, 10));
    return isValid(date) ? date : undefined;
}

export function formatDate(value: string | null | undefined, region?: string): string {
    const date = parseDate(value ?? null);
    return date
        ? new Intl.DateTimeFormat(region, { year: 'numeric', month: '2-digit', day: '2-digit' }).format(date)
        : '';
}

export function formatNumber(
    value: number | string | null | undefined,
    decimalPlaces: number,
    unit?: string | null,
    region?: string,
): string {
    if (value == null || value === '') return '';
    const parsed = Number(value);
    if (!Number.isFinite(parsed)) return '';
    const digits = Number.isInteger(decimalPlaces) && decimalPlaces >= 0 && decimalPlaces <= 6 ? decimalPlaces : 0;
    const formatted = new Intl.NumberFormat(region, {
        minimumFractionDigits: digits,
        maximumFractionDigits: digits,
    }).format(parsed);
    return unit ? `${formatted} ${unit}` : formatted;
}

export function formatFormulaValue(
    value: string | number | boolean | null | undefined,
    unit?: string | null,
    labels: Pick<typeof de, 'yes' | 'no'> = de,
    region?: string,
): string {
    if (value == null) return '';
    if (typeof value === 'boolean') return value ? labels.yes : labels.no;
    if (typeof value !== 'number') return value;
    const formatted = region ? value.toLocaleString(region, { maximumSignificantDigits: 17 }) : String(value);
    return unit ? `${formatted} ${unit}` : formatted;
}

export function formatDuration(value: number | string | null | undefined): string {
    if (value == null || value === '') return '';
    const minutes = Number(value);
    if (!Number.isSafeInteger(minutes) || minutes < 0 || minutes > 5999999) return '';
    return `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, '0')}`;
}

export function parseDuration(value: string): number | null | undefined {
    if (!value.trim()) return null;
    const match = /^(\d{1,5}):([0-5]\d)$/.exec(value.trim());
    if (!match) return undefined;
    return Number(match[1]) * 60 + Number(match[2]);
}

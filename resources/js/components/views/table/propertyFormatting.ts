import { isValid, parseISO } from 'date-fns';

export function parseDate(value: string | null): Date | undefined {
    if (!value) return undefined;
    const date = parseISO(value.slice(0, 10));
    return isValid(date) ? date : undefined;
}

export function formatDate(value: string | null | undefined): string {
    const date = parseDate(value ?? null);
    return date
        ? new Intl.DateTimeFormat(undefined, { year: 'numeric', month: '2-digit', day: '2-digit' }).format(date)
        : '';
}

export function formatNumber(
    value: number | string | null | undefined,
    decimalPlaces: number,
    unit?: string | null,
): string {
    if (value == null || value === '') return '';
    const parsed = Number(value);
    if (!Number.isFinite(parsed)) return '';
    const digits = Number.isInteger(decimalPlaces) && decimalPlaces >= 0 && decimalPlaces <= 6 ? decimalPlaces : 0;
    const formatted = new Intl.NumberFormat(undefined, {
        minimumFractionDigits: digits,
        maximumFractionDigits: digits,
    }).format(parsed);
    return unit ? `${formatted} ${unit}` : formatted;
}

export function formatFormulaValue(value: string | number | boolean | null | undefined, unit?: string | null): string {
    if (value == null) return '';
    if (typeof value === 'boolean') return value ? 'Ja' : 'Nein';
    return typeof value === 'number' && unit ? `${value} ${unit}` : String(value);
}

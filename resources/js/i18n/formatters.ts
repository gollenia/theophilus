import { de, deAT, enGB, enUS } from 'date-fns/locale';

const calendars = { 'de-AT': deAT, 'de-DE': de, 'de-CH': de, 'en-GB': enGB, 'en-US': enUS };
export type RegionalFormat = keyof typeof calendars;

export function createFormatters(region: RegionalFormat) {
    const dates = new Intl.DateTimeFormat(region, { dateStyle: 'full' });
    const times = new Intl.DateTimeFormat(region, { timeStyle: 'short' });
    const numbers = new Intl.NumberFormat(region);
    const relative = new Intl.RelativeTimeFormat(region, { numeric: 'auto' });
    return {
        calendarLocale: calendars[region],
        date: dates.format,
        time: times.format,
        dateTime: new Intl.DateTimeFormat(region, { dateStyle: 'medium', timeStyle: 'short' }).format,
        number: numbers.format,
        decimal: (value: number, maximumFractionDigits: number) =>
            value.toLocaleString(region, { maximumFractionDigits }),
        percent: (ratio: number) => ratio.toLocaleString(region, { style: 'percent', maximumFractionDigits: 0 }),
        shortDate: (value: Date) =>
            value.toLocaleDateString(region, { day: 'numeric', month: 'short', year: '2-digit' }),
        relative: relative.format.bind(relative),
    };
}

import { de, deAT, enGB, enUS } from 'date-fns/locale';

const calendars = { 'de-AT': deAT, 'de-DE': de, 'de-CH': de, 'en-GB': enGB, 'en-US': enUS };
export type RegionalFormat = keyof typeof calendars;

export function createFormatters(region: RegionalFormat) {
    const dates = new Intl.DateTimeFormat(region, { dateStyle: 'full' });
    const times = new Intl.DateTimeFormat(region, { timeStyle: 'short' });
    const numbers = new Intl.NumberFormat(region);
    const relative = new Intl.RelativeTimeFormat(region, { numeric: 'auto' });
    return {
        fileSize: (bytes: number | null) => {
            if (bytes === null) return '–';
            if (bytes < 1024) return `${bytes} B`;
            const mb = bytes >= 1048576;
            return `${(bytes / (mb ? 1048576 : 1024)).toLocaleString(region, { maximumFractionDigits: 1 })} ${mb ? 'MB' : 'KB'}`;
        },
        calendarDay: (day?: string | null, year: 'numeric' | '2-digit' | false = '2-digit') =>
            day
                ? new Date(`${day}T12:00:00`).toLocaleDateString(region, {
                      day: 'numeric',
                      month: 'short',
                      year: year || undefined,
                  })
                : '–',
        clockTime: (time?: string | null) => (time ? times.format(new Date(`2000-01-01T${time}`)) : ''),
        numericDate: (date: Date) =>
            date.toLocaleDateString(region, { day: '2-digit', month: '2-digit', year: 'numeric' }),
        region,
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

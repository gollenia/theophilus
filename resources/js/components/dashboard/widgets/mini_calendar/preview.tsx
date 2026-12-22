import type { Day } from 'date-fns';
import type { TFunction } from 'i18next';
import { CalendarDays } from 'lucide-react';
import { useFormatters } from '@/i18n';

function Weekdays() {
    const { calendarLocale } = useFormatters();
    const start = calendarLocale.options?.weekStartsOn ?? 0;
    return Array.from({ length: 7 }, (_, i) => {
        const day = ((start + i) % 7) as Day;
        return <span key={day}>{calendarLocale.localize.day(day, { width: 'short' })}</span>;
    });
}

export function miniCalendarPreview(t: TFunction<'planning'>) {
    return {
        label: t('miniCalendar'),
        icon: CalendarDays,
        description: t('miniDescription'),
        preview: (
            <div className="space-y-2 text-center">
                <p className="font-medium">{t('calendar')}</p>
                <div className="grid grid-cols-7 gap-1 text-muted-foreground">
                    <Weekdays />
                    {Array.from({ length: 14 }, (_, index) => index + 1).map((day) => (
                        <span key={day}>{day}</span>
                    ))}
                </div>
            </div>
        ),
    };
}

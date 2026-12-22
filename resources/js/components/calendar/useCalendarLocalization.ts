import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import type { EventCalendarI18nOverrides } from '@/components/reui/event-calendar/event-calendar-i18n';
import { useFormatters, useLocalization } from '@/i18n';

export function useCalendarLocalization() {
    const { t } = useTranslation('common');
    const { calendarLocale: locale } = useFormatters();
    const { regional_format: region } = useLocalization();
    const i18n = useMemo<EventCalendarI18nOverrides>(
        () => ({
            labels: {
                ...t('calendar.labels', { returnObjects: true }),
                more: (count) => t('calendar.more', { count }),
                noEvents: t('calendar.noEvents'),
                events: (count) => t('calendar.events', { count }),
                week: (number) => t('calendar.week', { number }),
                dropNotAllowed: t('calendar.dropNotAllowed'),
                timeFrom: (time) => t('calendar.from', { time }),
                timeUntil: (time) => t('calendar.until', { time }),
                toggleDayEvents: (count, expanded) => t(expanded ? 'calendar.collapse' : 'calendar.expand', { count }),
                eventDetails: (title) => t('calendar.details', { title }),
                timeRange: (from, to) => [from, to].join('–'),
            },
            formats: {
                dayTitle: 'PPPP',
                agendaDayHeader:
                    region === 'en-US' ? 'EEEE, MMMM d' : region === 'en-GB' ? 'EEEE d MMMM' : 'EEEE, d. MMMM',
                moreDayHeader:
                    region === 'en-US' ? 'EEEE, MMMM d' : region === 'en-GB' ? 'EEEE d MMMM' : 'EEEE, d. MMMM',
                eventTime: 'p',
                timeGutter: 'p',
                timeGutterMinute: 'p',
            },
            viewNames: {
                month: t('calendar.month'),
                week: t('calendar.weekView'),
                day: t('calendar.day'),
                days: (count) => t('calendar.days', { count }),
                agenda: t('calendar.agenda'),
                resource: t('calendar.labels.resources'),
            },
        }),
        [t, region],
    );
    return { locale, i18n };
}

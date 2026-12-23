import { Link } from '@inertiajs/react';
import { useTranslation } from 'react-i18next';
import { useGoogleCalendar } from '@/components/calendar/GoogleCalendarContext';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { SidebarSection } from '@/components/workspace/SidebarSection';
import { index as calendarSettings } from '@/routes/settings/google-calendar';
import { googleCalendarColors } from './googleCalendarEvents';
import { googleSource, localSources } from './useCalendarSelection';

function checkboxColor(color: string | null, checked: boolean) {
    const colors = googleCalendarColors(color);
    if (!colors) return;
    return {
        borderColor: colors.main,
        backgroundColor: checked ? colors.main : undefined,
        color: colors.onContainer,
    };
}

export function GoogleCalendarList() {
    const { t } = useTranslation('navigation');
    const { connected, calendars, loading, error, selection } = useGoogleCalendar();
    const { hidden, count, allVisible, setVisible } = selection;
    const row =
        'min-w-0 cursor-pointer gap-2.5 rounded-md px-2.5 py-2 hover:bg-accent/50 mobile-nav:min-h-11 mobile-nav:text-base';

    function sourceCheckbox(id: string, name: string, color: string | null) {
        const checked = !hidden.has(id);
        return (
            <Label key={id} className={`${row} font-normal`} title={name}>
                <Checkbox
                    checked={checked}
                    onCheckedChange={(value) => setVisible(value, id)}
                    style={checkboxColor(color, checked)}
                />
                <span className="truncate">{name}</span>
            </Label>
        );
    }

    return (
        <SidebarSection title={t('sidebar.calendar')} sectionKey="calendars">
            <Label className={`${row} mt-2`}>
                <Checkbox
                    checked={allVisible}
                    indeterminate={count > 0 && !allVisible}
                    onCheckedChange={() => setVisible(!allVisible)}
                />
                {t('events.all')}
            </Label>
            <fieldset className="mt-2 grid min-w-0 grid-cols-1 gap-0.5">
                <legend className="mb-1 px-2.5 text-xs font-medium text-muted-foreground mobile-nav:text-sm">
                    {t('events.localCalendar')}
                </legend>
                {localSources.map(({ type, label, color }) => sourceCheckbox(type, t(label), color))}
            </fieldset>
            <fieldset className="mt-3 grid min-w-0 grid-cols-1 gap-0.5 border-t border-neutral-300 pt-2 dark:border-neutral-700">
                <legend className="mx-2.5 px-1 text-xs font-medium text-muted-foreground mobile-nav:text-sm">
                    {t('events.googleCalendar')}
                </legend>
                {calendars.map(({ id, name, color }) => sourceCheckbox(googleSource(id), name, color))}
                {!connected ? (
                    <Link
                        href={calendarSettings()}
                        className="block px-2.5 py-1 text-xs text-muted-foreground hover:underline"
                    >
                        {t('events.connect')}
                    </Link>
                ) : error ? (
                    <p role="alert" className="px-2.5 py-1 text-xs text-destructive">
                        {error}
                    </p>
                ) : loading && calendars.length === 0 ? (
                    <p className="px-2.5 py-1 text-xs text-muted-foreground">{t('events.calendarsLoading')}</p>
                ) : !calendars.length ? (
                    <p className="px-2.5 py-1 text-xs text-muted-foreground">{t('events.none')}</p>
                ) : null}
            </fieldset>
        </SidebarSection>
    );
}

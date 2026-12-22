import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';

export function CalendarPropertySwitch({
    checked,
    onChange,
}: {
    checked: boolean;
    onChange: (checked: boolean) => void;
}) {
    const { t: tView } = useTranslation('collections');

    const id = useId();
    return (
        <div className="grid gap-1.5">
            <div className="flex items-center justify-between gap-3">
                <Label htmlFor={id}>{tView('showInCalendar')}</Label>
                <Switch id={id} checked={checked} onCheckedChange={onChange} aria-describedby={`${id}-hint`} />
            </div>
            <p id={`${id}-hint`} className="text-xs text-muted-foreground">
                {tView('calendarHint')}
            </p>
        </div>
    );
}

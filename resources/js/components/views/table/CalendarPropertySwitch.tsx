import { useId } from 'react';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';

export function CalendarPropertySwitch({
    checked,
    onChange,
}: {
    checked: boolean;
    onChange: (checked: boolean) => void;
}) {
    const id = useId();
    return (
        <div className="grid gap-1.5">
            <div className="flex items-center justify-between gap-3">
                <Label htmlFor={id}>Im Kalender anzeigen</Label>
                <Switch id={id} checked={checked} onCheckedChange={onChange} aria-describedby={`${id}-hint`} />
            </div>
            <p id={`${id}-hint`} className="text-xs text-muted-foreground">
                Alle Mitglieder des Workspaces sehen Einträge mit diesem Datum im Hauptkalender.
            </p>
        </div>
    );
}

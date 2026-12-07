import { useId } from 'react';
import { Switch } from '@/components/ui/switch';

export function WriteAccessSwitch({
    checked,
    onCheckedChange,
    disabled,
    recipient,
}: {
    checked: boolean;
    onCheckedChange: (checked: boolean) => void;
    disabled?: boolean;
    recipient?: string;
}) {
    const switchId = useId();
    return (
        <label htmlFor={switchId} className="inline-flex shrink-0 items-center gap-2 text-sm">
            Schreibzugriff
            <Switch
                id={switchId}
                checked={checked}
                onCheckedChange={onCheckedChange}
                disabled={disabled}
                aria-label={recipient ? `Schreibzugriff für ${recipient}` : 'Schreibzugriff'}
            />
        </label>
    );
}

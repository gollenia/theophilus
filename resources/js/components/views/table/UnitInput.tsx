import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

export function UnitInput({
    value,
    onChange,
    compact = false,
}: {
    compact?: boolean;
    value: string;
    onChange: (value: string) => void;
}) {
    const id = useId();
    const { t: tView } = useTranslation('collections');

    return (
        <div className="grid min-w-0 content-start gap-2">
            <Label htmlFor={id}>{tView(compact ? 'repeater.unit' : 'unit')}</Label>
            <Input
                id={id}
                value={value}
                onChange={(event) => onChange(event.target.value)}
                maxLength={50}
                placeholder={compact ? undefined : tView('unitExample')}
            />
            {!compact && <p className="text-xs text-muted-foreground">{tView('unitHint')}</p>}
        </div>
    );
}

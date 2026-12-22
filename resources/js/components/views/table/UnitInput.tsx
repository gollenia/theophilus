import { useTranslation } from 'react-i18next';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

export function UnitInput({ value, onChange }: { value: string; onChange: (value: string) => void }) {
    const { t: tView } = useTranslation('collections');

    return (
        <div className="grid gap-2">
            <Label htmlFor="property-unit">{tView('unit')}</Label>
            <Input
                id="property-unit"
                value={value}
                onChange={(event) => onChange(event.target.value)}
                maxLength={50}
                placeholder={tView('unitExample')}
            />
            <p className="text-xs text-muted-foreground">{tView('unitHint')}</p>
        </div>
    );
}

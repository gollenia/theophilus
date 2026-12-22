import { useTranslation } from 'react-i18next';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

const decimalPlaces = [0, 1, 2, 3, 4, 5, 6];

export function DecimalPlacesSelect({ value, onChange }: { value: number; onChange: (value: number) => void }) {
    const { t: tView } = useTranslation('collections');

    return (
        <div className="grid gap-2">
            <Label htmlFor="decimal-places" className="text-sm font-medium">
                {tView('decimals')}
            </Label>
            <Select
                items={Object.fromEntries(decimalPlaces.map((digits) => [String(digits), String(digits)]))}
                value={String(value)}
                onValueChange={(next) => {
                    if (next !== null) onChange(Number(next));
                }}
            >
                <SelectTrigger id="decimal-places" className="w-full">
                    <SelectValue />
                </SelectTrigger>
                <SelectContent>
                    {decimalPlaces.map((digits) => (
                        <SelectItem key={digits} value={String(digits)}>
                            {digits}
                        </SelectItem>
                    ))}
                </SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground">{tView('decimalsHint')}</p>
        </div>
    );
}

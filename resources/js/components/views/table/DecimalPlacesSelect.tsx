import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

const decimalPlaces = [0, 1, 2, 3, 4, 5, 6];

export function DecimalPlacesSelect({
    value,
    onChange,
    compact = false,
}: {
    compact?: boolean;
    value: number;
    onChange: (value: number) => void;
}) {
    const id = useId();
    const { t: tView } = useTranslation('collections');

    return (
        <div className="grid min-w-0 content-start gap-2">
            <Label htmlFor={id} className="text-sm font-medium">
                {tView('decimals')}
            </Label>
            <Select
                items={Object.fromEntries(decimalPlaces.map((digits) => [String(digits), String(digits)]))}
                value={String(value)}
                onValueChange={(next) => {
                    if (next !== null) onChange(Number(next));
                }}
            >
                <SelectTrigger id={id} className="w-full">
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
            {!compact && <p className="text-xs text-muted-foreground">{tView('decimalsHint')}</p>}
        </div>
    );
}

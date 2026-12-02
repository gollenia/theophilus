import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

export function DecimalPlacesSelect({ value, onChange }: { value: number; onChange: (value: number) => void }) {
    return (
        <div className="grid gap-2">
            <Label htmlFor="decimal-places" className="text-sm font-medium">
                Nachkommastellen
            </Label>
            <Select
                items={Object.fromEntries(Array.from({ length: 7 }, (_, digits) => [String(digits), String(digits)]))}
                value={String(value)}
                onValueChange={(next) => {
                    if (next !== null) onChange(Number(next));
                }}
            >
                <SelectTrigger id="decimal-places" className="w-full">
                    <SelectValue />
                </SelectTrigger>
                <SelectContent>
                    {Array.from({ length: 7 }, (_, digits) => (
                        <SelectItem key={digits} value={String(digits)}>
                            {digits}
                        </SelectItem>
                    ))}
                </SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground">
                Bestimmt die Anzeige. Gespeicherte Werte bleiben unverändert.
            </p>
        </div>
    );
}

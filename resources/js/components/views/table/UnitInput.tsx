import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

export function UnitInput({ value, onChange }: { value: string; onChange: (value: string) => void }) {
    return (
        <div className="grid gap-2">
            <Label htmlFor="property-unit">Einheit (optional)</Label>
            <Input
                id="property-unit"
                value={value}
                onChange={(event) => onChange(event.target.value)}
                maxLength={50}
                placeholder="z. B. kg, km oder €"
            />
            <p className="text-xs text-muted-foreground">Die Einheit wird hinter dem Wert angezeigt.</p>
        </div>
    );
}

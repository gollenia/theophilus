import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

export function DecimalPlacesSelect({ value, onChange }: { value: number; onChange: (value: number) => void }) {
    return <div className="grid gap-2"><label htmlFor="decimal-places" className="text-sm font-medium">Nachkommastellen</label><Select value={String(value)} onValueChange={(next) => onChange(Number(next))}><SelectTrigger id="decimal-places" className="w-full"><SelectValue /></SelectTrigger><SelectContent>{Array.from({ length: 7 }, (_, digits) => <SelectItem key={digits} value={String(digits)}>{digits}</SelectItem>)}</SelectContent></Select><p className="text-xs text-muted-foreground">Bestimmt die Anzeige. Gespeicherte Werte bleiben unverändert.</p></div>;
}

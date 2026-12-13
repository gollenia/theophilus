import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { type MapStyle, mapStyles, resolveMapStyle } from './mapStyles';

export function MapStyleSelect({ value, onChange }: { value: MapStyle; onChange: (value: MapStyle) => void }) {
    return (
        <Select
            items={Object.fromEntries(Object.entries(mapStyles).map(([id, style]) => [id, style.label]))}
            value={value}
            onValueChange={(next) => next !== null && onChange(resolveMapStyle(next))}
        >
            <SelectTrigger aria-label="Kartenstil" className="w-40 bg-background shadow-sm">
                <SelectValue />
            </SelectTrigger>
            <SelectContent>
                {Object.entries(mapStyles).map(([id, style]) => (
                    <SelectItem key={id} value={id}>
                        {style.label}
                    </SelectItem>
                ))}
            </SelectContent>
        </Select>
    );
}

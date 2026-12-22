import { useTranslation } from 'react-i18next';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { type MapStyle, mapStyles, resolveMapStyle } from './mapStyles';

export function MapStyleSelect({ value, onChange }: { value: MapStyle; onChange: (value: MapStyle) => void }) {
    const { t: tDash } = useTranslation('dashboard');

    return (
        <Select
            items={Object.fromEntries(Object.entries(mapStyles).map(([id, style]) => [id, tDash(style.label)]))}
            value={value}
            onValueChange={(next) => next !== null && onChange(resolveMapStyle(next))}
        >
            <SelectTrigger aria-label={tDash('mapStyle')} className="w-40 bg-background shadow-sm">
                <SelectValue />
            </SelectTrigger>
            <SelectContent>
                {Object.entries(mapStyles).map(([id, style]) => (
                    <SelectItem key={id} value={id}>
                        {tDash(style.label)}
                    </SelectItem>
                ))}
            </SelectContent>
        </Select>
    );
}

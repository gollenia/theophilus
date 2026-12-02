import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { PropertyOptionBadge } from '../PropertyOptionBadge';
import type { PropertyOption } from '../types';

export function SelectEditor({
    options,
    selectedId,
    onSave,
    onClose,
}: {
    options: PropertyOption[];
    selectedId?: number;
    onSave: (optionId: number | null) => void;
    onClose: (save?: boolean) => void;
}) {
    return (
        <Select
            items={{
                none: 'Keine Auswahl',
                ...Object.fromEntries(options.map((option) => [String(option.id), option.label])),
            }}
            defaultOpen
            value={selectedId?.toString() ?? 'none'}
            onValueChange={(value) => {
                if (value === null) return;
                onSave(value === 'none' ? null : Number(value));
                onClose();
            }}
        >
            <SelectTrigger className="h-full w-full rounded-none border-0 shadow-none">
                <SelectValue placeholder="Auswählen" />
            </SelectTrigger>
            <SelectContent>
                <SelectItem value="none">Keine Auswahl</SelectItem>
                {options.map((option) => (
                    <SelectItem key={option.id} value={option.id.toString()}>
                        <PropertyOptionBadge option={option} />
                    </SelectItem>
                ))}
            </SelectContent>
        </Select>
    );
}

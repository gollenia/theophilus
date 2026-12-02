import { Checkbox } from '@/components/ui/checkbox';

export function BooleanCell({ value, onChange }: { value: boolean | null; onChange: (value: boolean) => void }) {
    return (
        <div className="flex h-full items-center px-3">
            <Checkbox checked={value ?? false} onCheckedChange={(checked) => onChange(checked === true)} />
        </div>
    );
}

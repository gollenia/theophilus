import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

export function ChartChoice({
    label,
    value,
    options,
    placeholder,
    disabled,
    onChange,
}: {
    label: string;
    value: string | null;
    placeholder?: string;
    disabled?: boolean;
    options: { value: string; label: string }[];
    onChange: (value: string) => void;
}) {
    return (
        <div className="space-y-1">
            <span className="text-xs font-medium">{label}</span>
            <Select
                items={Object.fromEntries(options.map((option) => [option.value, option.label]))}
                disabled={disabled}
                value={value}
                onValueChange={(next) => {
                    if (next !== null) onChange(next);
                }}
            >
                <SelectTrigger className="min-w-0 w-full bg-background" size="sm" aria-label={label}>
                    <SelectValue placeholder={placeholder} className="block min-w-0 truncate" />
                </SelectTrigger>
                <SelectContent>
                    {options.map((option) => (
                        <SelectItem key={option.value} value={option.value}>
                            {option.label}
                        </SelectItem>
                    ))}
                </SelectContent>
            </Select>
        </div>
    );
}

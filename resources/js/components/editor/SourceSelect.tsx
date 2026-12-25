import { useRef } from 'react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
export function SourceSelect({
    label,
    items,
    value,
    onChange,
    onSelectedClose,
}: {
    label: string;
    items: Record<string, string>;
    value: string;
    onChange: (value: string) => void;
    onSelectedClose?: () => void;
}) {
    const selected = useRef(false);
    return (
        <Select
            items={items}
            onOpenChange={(open) => {
                if (open) selected.current = false;
            }}
            value={value}
            onValueChange={(value) => {
                if (value) {
                    selected.current = true;
                    onChange(value);
                }
            }}
        >
            <SelectTrigger
                aria-label={label}
                title={label}
                size="sm"
                className="min-w-16 shrink-0 gap-1 border-0 px-1.5 text-xs text-muted-foreground shadow-none hover:bg-muted hover:text-foreground dark:bg-transparent [&_svg]:size-3"
            >
                <SelectValue />
            </SelectTrigger>
            <SelectContent
                align="end"
                alignItemWithTrigger={false}
                finalFocus={() => {
                    if (!selected.current || !onSelectedClose) return true;
                    onSelectedClose();
                    return false;
                }}
            >
                {Object.entries(items).map(([value, label]) => (
                    <SelectItem key={value} value={value}>
                        {label}
                    </SelectItem>
                ))}
            </SelectContent>
        </Select>
    );
}

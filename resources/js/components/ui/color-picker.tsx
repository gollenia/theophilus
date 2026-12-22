import { Check } from 'lucide-react';
import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Popover, PopoverContent, PopoverTitle, PopoverTrigger } from '@/components/ui/popover';
import { colorPalette } from '@/lib/color-palette';

type ColorPickerProps = {
    value: string | null;
    onChange: (value: string | null) => void;
    label: string;
    inline?: boolean;
};

export function ColorPicker({ value, onChange, label, inline = false }: ColorPickerProps) {
    const { t } = useTranslation('common');
    const [open, setOpen] = useState(false);
    const group = useId();
    const selected = value === null || value === 'default' ? 'default' : value;
    const color = selected in colorPalette ? colorPalette[selected as keyof typeof colorPalette] : null;
    const swatches = (
        <div role="radiogroup" aria-label={label} className="grid grid-cols-6 gap-2">
            {Object.entries(colorPalette).map(([key, style]) => (
                <label key={key} className="relative cursor-pointer" title={t(style.labelKey)}>
                    <input
                        aria-label={t(style.labelKey)}
                        checked={selected === key}
                        className="peer sr-only"
                        name={group}
                        onChange={() => {
                            onChange(key === 'default' ? null : key);
                            setOpen(false);
                        }}
                        type="radio"
                    />
                    <span
                        className={`flex size-8 items-center justify-center rounded-full ${style.swatch} text-stone-950 peer-focus-visible:ring-2 peer-focus-visible:ring-ring peer-focus-visible:ring-offset-2`}
                    >
                        {selected === key && <Check aria-hidden="true" className="size-4" />}
                    </span>
                </label>
            ))}
        </div>
    );
    if (inline) return swatches;
    return (
        <Popover open={open} onOpenChange={setOpen}>
            <PopoverTrigger
                render={
                    <button
                        type="button"
                        aria-label={label}
                        title={color ? `${label}: ${t(color.labelKey)}` : label}
                        className={`size-7 shrink-0 rounded-full border border-foreground/15 outline-none transition-shadow hover:ring-2 hover:ring-foreground/25 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 ${color?.swatch ?? ''}`}
                        style={!color && value?.startsWith('#') ? { backgroundColor: value } : undefined}
                    />
                }
            />
            <PopoverContent align="start" className="w-fit">
                <PopoverTitle>{label}</PopoverTitle>
                {swatches}
            </PopoverContent>
        </Popover>
    );
}

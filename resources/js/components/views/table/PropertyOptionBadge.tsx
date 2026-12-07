import type { CSSProperties } from 'react';
import { Badge } from '@/components/ui/badge';
import { colorPalette } from '@/lib/color-palette';
import type { PropertyOption } from './types';

export function PropertyOptionBadge({ option }: { option: PropertyOption }) {
    const paletteColor =
        option.color && option.color in colorPalette ? colorPalette[option.color as keyof typeof colorPalette] : null;
    return (
        <Badge
            variant="secondary"
            className={
                paletteColor
                    ? paletteColor.icon
                    : option.color
                      ? 'bg-[color-mix(in_srgb,var(--property-option-color)_20%,var(--background))] text-[color-mix(in_srgb,var(--property-option-color)_30%,var(--foreground))]'
                      : undefined
            }
            style={
                option.color && !paletteColor
                    ? ({ '--property-option-color': option.color } as CSSProperties)
                    : undefined
            }
        >
            {option.status_group && (
                <span aria-hidden="true" className="mr-1 size-2 shrink-0 rounded-full bg-current" />
            )}
            {option.label}
        </Badge>
    );
}

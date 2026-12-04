import type { CSSProperties } from 'react';
import { Badge } from '@/components/ui/badge';
import type { PropertyOption } from './types';

export function PropertyOptionBadge({ option }: { option: PropertyOption }) {
    return (
        <Badge
            variant="secondary"
            className={
                option.color
                    ? 'bg-[color-mix(in_srgb,var(--property-option-color)_20%,var(--background))] text-[color-mix(in_srgb,var(--property-option-color)_30%,var(--foreground))]'
                    : undefined
            }
            style={option.color ? ({ '--property-option-color': option.color } as CSSProperties) : undefined}
        >
            {option.label}
        </Badge>
    );
}

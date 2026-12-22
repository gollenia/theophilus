import { icons } from 'lucide-react';
import type { TElement } from 'platejs';
import { useTranslation } from 'react-i18next';
import { colorPalette, colorStyle } from '@/lib/color-palette';

export type BlockMarker = { type: 'emoji' | 'lucide'; icon: string; color?: string };

export function readBlockMarker(element: TElement): BlockMarker | null {
    const value = element.blockMarker;
    if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
    const marker = value as Record<string, unknown>;
    if ((marker.type !== 'emoji' && marker.type !== 'lucide') || typeof marker.icon !== 'string' || !marker.icon)
        return null;
    if (marker.type === 'lucide' && !Object.hasOwn(icons, marker.icon)) return null;
    const color =
        typeof marker.color === 'string' && Object.hasOwn(colorPalette, marker.color) && marker.color !== 'default'
            ? marker.color
            : undefined;
    return { type: marker.type, icon: marker.icon, ...(color ? { color } : {}) };
}

export function BlockMarkerIcon({ marker }: { marker: BlockMarker }) {
    const { t: tEditor } = useTranslation('editor');

    const Icon =
        marker.type === 'lucide' && Object.hasOwn(icons, marker.icon) ? icons[marker.icon as keyof typeof icons] : null;
    return (
        <span
            role="img"
            aria-label={tEditor('markerLabel', { icon: marker.icon })}
            className={`inline-flex size-7 items-center justify-center rounded-md text-base ${marker.color ? colorStyle(marker.color).icon : 'text-muted-foreground'}`}
        >
            {Icon ? <Icon aria-hidden="true" className="size-4" /> : <span aria-hidden="true">{marker.icon}</span>}
        </span>
    );
}

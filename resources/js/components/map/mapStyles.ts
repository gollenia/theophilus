export const mapStyles = {
    street: { label: 'street', url: 'https://styles.maptoolkit.org/street.json' },
    hiking: { label: 'hiking', url: 'https://styles.maptoolkit.org/hiking.json' },
    winter: { label: 'winter', url: 'https://styles.maptoolkit.org/winter.json' },
    summer: { label: 'summer', url: 'https://styles.maptoolkit.org/summer.json' },
    cycling: { label: 'cycling', url: 'https://styles.maptoolkit.org/cycling.json' },
} as const;

export type MapStyle = keyof typeof mapStyles;

export function resolveMapStyle(value: string | null): MapStyle {
    return value !== null && Object.hasOwn(mapStyles, value) ? (value as MapStyle) : 'street';
}

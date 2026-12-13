export const mapStyles = {
    street: { label: 'Street', url: 'https://styles.maptoolkit.org/street.json' },
    hiking: { label: 'Hiking', url: 'https://styles.maptoolkit.org/hiking.json' },
    winter: { label: 'Winter', url: 'https://styles.maptoolkit.org/winter.json' },
    summer: { label: 'Summer', url: 'https://styles.maptoolkit.org/summer.json' },
    cycling: { label: 'Cycling', url: 'https://styles.maptoolkit.org/cycling.json' },
} as const;

export type MapStyle = keyof typeof mapStyles;

export function resolveMapStyle(value: string | null): MapStyle {
    return value !== null && Object.hasOwn(mapStyles, value) ? (value as MapStyle) : 'street';
}

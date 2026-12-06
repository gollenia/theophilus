export const calloutColors = [
    { key: 'rose', label: 'Rose', className: 'bg-rose-100 text-rose-900' },
    { key: 'orange', label: 'Orange', className: 'bg-orange-100 text-orange-900' },
    { key: 'amber', label: 'Gelb', className: 'bg-amber-100 text-amber-900' },
    { key: 'lime', label: 'Grün', className: 'bg-lime-100 text-lime-900' },
    { key: 'sky', label: 'Blau', className: 'bg-sky-100 text-sky-900' },
    { key: 'purple', label: 'Violett', className: 'bg-purple-100 text-purple-900' },
] as const;

const legacyColors: Record<string, (typeof calloutColors)[number]['key']> = {
    'color-mix(in srgb, #ef4444 14%, var(--background))': 'rose',
    'color-mix(in srgb, #f97316 14%, var(--background))': 'orange',
    'color-mix(in srgb, #eab308 18%, var(--background))': 'amber',
    'color-mix(in srgb, #22c55e 14%, var(--background))': 'lime',
    'color-mix(in srgb, #3b82f6 14%, var(--background))': 'sky',
    'color-mix(in srgb, #a855f7 14%, var(--background))': 'purple',
    'color-mix(in srgb, #ec4899 14%, var(--background))': 'rose',
};

export function resolveCalloutColor(value: unknown) {
    if (typeof value !== 'string') return undefined;
    const key = legacyColors[value] ?? value;
    return calloutColors.find((color) => color.key === key);
}

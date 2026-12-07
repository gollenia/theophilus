export const calloutColors = [
    { key: 'red', label: 'Rot', className: 'bg-red-100 text-red-900 dark:bg-red-900 dark:text-red-100' },
    {
        key: 'orange',
        label: 'Orange',
        className: 'bg-orange-100 text-orange-900 dark:bg-orange-900 dark:text-orange-100',
    },
    { key: 'amber', label: 'Amber', className: 'bg-amber-100 text-amber-900 dark:bg-amber-900 dark:text-amber-100' },
    {
        key: 'yellow',
        label: 'Gelb',
        className: 'bg-yellow-100 text-yellow-900 dark:bg-yellow-900 dark:text-yellow-100',
    },
    { key: 'lime', label: 'Limette', className: 'bg-lime-100 text-lime-900 dark:bg-lime-900 dark:text-lime-100' },
    { key: 'green', label: 'Grün', className: 'bg-green-100 text-green-900 dark:bg-green-900 dark:text-green-100' },
    {
        key: 'emerald',
        label: 'Smaragd',
        className: 'bg-emerald-100 text-emerald-900 dark:bg-emerald-900 dark:text-emerald-100',
    },
    { key: 'teal', label: 'Türkis', className: 'bg-teal-100 text-teal-900 dark:bg-teal-900 dark:text-teal-100' },
    { key: 'cyan', label: 'Cyan', className: 'bg-cyan-100 text-cyan-900 dark:bg-cyan-900 dark:text-cyan-100' },
    { key: 'sky', label: 'Himmelblau', className: 'bg-sky-100 text-sky-900 dark:bg-sky-900 dark:text-sky-100' },
    { key: 'blue', label: 'Blau', className: 'bg-blue-100 text-blue-900 dark:bg-blue-900 dark:text-blue-100' },
    {
        key: 'indigo',
        label: 'Indigo',
        className: 'bg-indigo-100 text-indigo-900 dark:bg-indigo-900 dark:text-indigo-100',
    },
    {
        key: 'violet',
        label: 'Violett',
        className: 'bg-violet-100 text-violet-900 dark:bg-violet-900 dark:text-violet-100',
    },
    {
        key: 'purple',
        label: 'Purpur',
        className: 'bg-purple-100 text-purple-900 dark:bg-purple-900 dark:text-purple-100',
    },
    {
        key: 'fuchsia',
        label: 'Fuchsia',
        className: 'bg-fuchsia-100 text-fuchsia-900 dark:bg-fuchsia-900 dark:text-fuchsia-100',
    },
    { key: 'pink', label: 'Pink', className: 'bg-pink-100 text-pink-900 dark:bg-pink-900 dark:text-pink-100' },
    { key: 'rose', label: 'Rose', className: 'bg-rose-100 text-rose-900 dark:bg-rose-900 dark:text-rose-100' },
    {
        key: 'neutral',
        label: 'Neutral',
        className: 'bg-neutral-100 text-neutral-900 dark:bg-neutral-900 dark:text-neutral-100',
    },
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

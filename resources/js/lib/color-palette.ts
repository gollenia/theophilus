export const colorPalette = {
    default: {
        label: 'Neutral',
        icon: 'bg-neutral-100 text-neutral-800 dark:bg-neutral-700 dark:text-neutral-100',
        dot: 'bg-neutral-400',
        swatch: 'bg-neutral-400',
    },
    red: { label: 'Rot', icon: 'bg-red-100 text-red-900', dot: 'bg-red-500', swatch: 'bg-red-400' },
    orange: { label: 'Orange', icon: 'bg-orange-100 text-orange-900', dot: 'bg-orange-500', swatch: 'bg-orange-400' },
    amber: { label: 'Bernstein', icon: 'bg-amber-100 text-amber-900', dot: 'bg-amber-500', swatch: 'bg-amber-400' },
    yellow: { label: 'Gelb', icon: 'bg-yellow-100 text-yellow-900', dot: 'bg-yellow-500', swatch: 'bg-yellow-400' },
    lime: { label: 'Limette', icon: 'bg-lime-100 text-lime-900', dot: 'bg-lime-500', swatch: 'bg-lime-400' },
    green: { label: 'Grün', icon: 'bg-green-100 text-green-900', dot: 'bg-green-500', swatch: 'bg-green-400' },
    emerald: {
        label: 'Smaragd',
        icon: 'bg-emerald-100 text-emerald-900',
        dot: 'bg-emerald-500',
        swatch: 'bg-emerald-400',
    },
    teal: { label: 'Türkis', icon: 'bg-teal-100 text-teal-900', dot: 'bg-teal-500', swatch: 'bg-teal-400' },
    cyan: { label: 'Cyan', icon: 'bg-cyan-100 text-cyan-900', dot: 'bg-cyan-500', swatch: 'bg-cyan-400' },
    sky: { label: 'Himmelblau', icon: 'bg-sky-100 text-sky-900', dot: 'bg-sky-500', swatch: 'bg-sky-400' },
    blue: { label: 'Blau', icon: 'bg-blue-100 text-blue-900', dot: 'bg-blue-500', swatch: 'bg-blue-400' },
    indigo: { label: 'Indigo', icon: 'bg-indigo-100 text-indigo-900', dot: 'bg-indigo-500', swatch: 'bg-indigo-400' },
    violet: { label: 'Violett', icon: 'bg-violet-100 text-violet-900', dot: 'bg-violet-500', swatch: 'bg-violet-400' },
    purple: { label: 'Lila', icon: 'bg-purple-100 text-purple-900', dot: 'bg-purple-500', swatch: 'bg-purple-400' },
    fuchsia: {
        label: 'Fuchsia',
        icon: 'bg-fuchsia-100 text-fuchsia-900',
        dot: 'bg-fuchsia-500',
        swatch: 'bg-fuchsia-400',
    },
    pink: { label: 'Pink', icon: 'bg-pink-100 text-pink-900', dot: 'bg-pink-500', swatch: 'bg-pink-400' },
    rose: { label: 'Rosa', icon: 'bg-rose-100 text-rose-900', dot: 'bg-rose-500', swatch: 'bg-rose-400' },
} as const;

export function colorStyle(color?: string | null) {
    return colorPalette[color as keyof typeof colorPalette] ?? colorPalette.default;
}

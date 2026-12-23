export const colorPalette = {
    default: {
        labelKey: 'colors.default',
        icon: 'bg-neutral-100 text-neutral-800 dark:bg-neutral-700 dark:text-neutral-100',
        dot: 'bg-neutral-400',
        swatch: 'bg-neutral-400',
    },
    red: { labelKey: 'colors.red', icon: 'bg-red-100 text-red-900', dot: 'bg-red-500', swatch: 'bg-red-400' },
    orange: {
        labelKey: 'colors.orange',
        icon: 'bg-orange-100 text-orange-900',
        dot: 'bg-orange-500',
        swatch: 'bg-orange-400',
    },
    amber: {
        labelKey: 'colors.amber',
        icon: 'bg-amber-100 text-amber-900',
        dot: 'bg-amber-500',
        swatch: 'bg-amber-400',
    },
    yellow: {
        labelKey: 'colors.yellow',
        icon: 'bg-yellow-100 text-yellow-900',
        dot: 'bg-yellow-500',
        swatch: 'bg-yellow-400',
    },
    lime: { labelKey: 'colors.lime', icon: 'bg-lime-100 text-lime-900', dot: 'bg-lime-500', swatch: 'bg-lime-400' },
    green: {
        labelKey: 'colors.green',
        icon: 'bg-green-100 text-green-900',
        dot: 'bg-green-500',
        swatch: 'bg-green-400',
    },
    emerald: {
        labelKey: 'colors.emerald',
        icon: 'bg-emerald-100 text-emerald-900',
        dot: 'bg-emerald-500',
        swatch: 'bg-emerald-400',
    },
    teal: { labelKey: 'colors.teal', icon: 'bg-teal-100 text-teal-900', dot: 'bg-teal-500', swatch: 'bg-teal-400' },
    cyan: { labelKey: 'colors.cyan', icon: 'bg-cyan-100 text-cyan-900', dot: 'bg-cyan-500', swatch: 'bg-cyan-400' },
    sky: { labelKey: 'colors.sky', icon: 'bg-sky-100 text-sky-900', dot: 'bg-sky-500', swatch: 'bg-sky-400' },
    blue: { labelKey: 'colors.blue', icon: 'bg-blue-100 text-blue-900', dot: 'bg-blue-500', swatch: 'bg-blue-400' },
    indigo: {
        labelKey: 'colors.indigo',
        icon: 'bg-indigo-100 text-indigo-900',
        dot: 'bg-indigo-500',
        swatch: 'bg-indigo-400',
    },
    violet: {
        labelKey: 'colors.violet',
        icon: 'bg-violet-100 text-violet-900',
        dot: 'bg-violet-500',
        swatch: 'bg-violet-400',
    },
    purple: {
        labelKey: 'colors.purple',
        icon: 'bg-purple-100 text-purple-900',
        dot: 'bg-purple-500',
        swatch: 'bg-purple-400',
    },
    fuchsia: {
        labelKey: 'colors.fuchsia',
        icon: 'bg-fuchsia-100 text-fuchsia-900',
        dot: 'bg-fuchsia-500',
        swatch: 'bg-fuchsia-400',
    },
    pink: { labelKey: 'colors.pink', icon: 'bg-pink-100 text-pink-900', dot: 'bg-pink-500', swatch: 'bg-pink-400' },
    rose: { labelKey: 'colors.rose', icon: 'bg-rose-100 text-rose-900', dot: 'bg-rose-500', swatch: 'bg-rose-400' },
} as const;

export function colorStyle(color?: string | null) {
    return colorPalette[color as keyof typeof colorPalette] ?? colorPalette.default;
}

export function workspaceColor(color?: string | null) {
    return color && color !== 'default' && Object.hasOwn(colorPalette, color)
        ? `var(--color-${color}-500)`
        : 'var(--color-neutral-400)';
}

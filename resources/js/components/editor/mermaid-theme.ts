export const mermaidThemes = {
    auto: 'Automatisch',
    default: 'Default',
    dark: 'Dark',
    forest: 'Forest',
    neutral: 'Neutral',
    base: 'Base',
    neo: 'Neo',
    'neo-dark': 'Neo Dark',
    redux: 'Redux',
    'redux-dark': 'Redux Dark',
    'redux-color': 'Redux Color',
    'redux-dark-color': 'Redux Dark Color',
} as const;

export type MermaidTheme = keyof typeof mermaidThemes;

export function getMermaidTheme(value: unknown): MermaidTheme {
    return typeof value === 'string' && Object.hasOwn(mermaidThemes, value) ? (value as MermaidTheme) : 'auto';
}

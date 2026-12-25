export const equationModes = {
    math: { language: 'latex', placeholder: 'E = mc^2', wrapper: '' },
    units: { language: 'units', placeholder: '9.81 m/s^2', wrapper: '\\pu' },
    chemistry: { language: 'chemistry', placeholder: '2 H2 + O2 -> 2 H2O', wrapper: '\\ce' },
} as const;

export function equationMode(value: unknown): keyof typeof equationModes {
    return value === 'units' || value === 'chemistry' ? value : 'math';
}

// Only KaTeX receives the wrapper. The editor and the stored node keep the original input.
export function equationExpression(element: Record<string, unknown>) {
    const source = String(element.texExpression ?? '');
    const { wrapper } = equationModes[equationMode(element.mode)];
    return wrapper && source.trim() ? `${wrapper}{${source}}` : source;
}

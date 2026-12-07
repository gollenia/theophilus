export type MermaidLook = 'classic' | 'neo' | 'handDrawn';

export function getMermaidLook(value: unknown): MermaidLook {
    return value === 'neo' || value === 'handDrawn' ? value : 'classic';
}

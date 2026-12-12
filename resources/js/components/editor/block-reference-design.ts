export type BlockReferenceDesign = 'link' | 'seamless' | 'accordion';

export function blockReferenceDesign(value: unknown): BlockReferenceDesign {
    return value === 'link' || value === 'accordion' ? value : 'seamless';
}

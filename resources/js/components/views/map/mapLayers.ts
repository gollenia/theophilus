export type MapLayer = 'standard' | 'simple' | 'terrain';

export function resolveMapLayer(value: string | null): MapLayer {
    return value === 'simple' || value === 'terrain' ? value : 'standard';
}

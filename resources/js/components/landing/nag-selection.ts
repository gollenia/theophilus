export type NagSelection = { kind: 'offer'; index: number } | { kind: 'countdown' };

export function selectNagScreen(
    offerCount: number,
    previous: NagSelection | null,
    random: () => number = Math.random,
): NagSelection {
    if (offerCount < 1) return { kind: 'countdown' };
    if (previous?.kind !== 'countdown' && random() < 0.25) return { kind: 'countdown' };

    const previousIndex = previous?.kind === 'offer' ? previous.index : -1;
    const excludePrevious = offerCount > 1 && previousIndex >= 0 && previousIndex < offerCount;
    const index = Math.floor(random() * (offerCount - Number(excludePrevious)));
    return { kind: 'offer', index: excludePrevious && index >= previousIndex ? index + 1 : index };
}

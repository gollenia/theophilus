export const cardColumns = [1, 2, 3, 4] as const;
export type CardColumns = (typeof cardColumns)[number];

export function readCardColumns(value: unknown) {
    return cardColumns.find((count) => count === value) ?? null;
}

export function childPageColumns(value: unknown, cards: number): CardColumns {
    const fixed = readCardColumns(value);
    if (fixed) return fixed;
    if (cards <= 1) return 1;
    return cards === 2 || cards === 4 ? 2 : 3;
}

import type { TElement } from 'platejs';

export function tableHighlightsHeader(table: TElement): boolean {
    if (typeof table.highlightHeader === 'boolean') return table.highlightHeader;
    const firstRow = table.children[0];
    return (
        !!firstRow &&
        'children' in firstRow &&
        Array.isArray(firstRow.children) &&
        firstRow.children.some(
            (cell: unknown) => typeof cell === 'object' && cell !== null && 'type' in cell && cell.type === 'th',
        )
    );
}

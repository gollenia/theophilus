import {
    getCellIndices,
    getLeftTableCell,
    getSelectedCellsBoundingBox,
    getTopTableCell,
    setBorderSize,
} from '@platejs/table';
import type { SlateEditor, TTableCellElement } from 'platejs';

type Side = 'top' | 'right' | 'bottom' | 'left';
export type BorderChoice = Side | 'outer' | 'all';

export function setCellBorders(
    editor: SlateEditor,
    cells: TTableCellElement[],
    choice: BorderChoice,
    size: 0 | 1,
): void {
    if (!cells.length) return;
    const bounds = getSelectedCellsBoundingBox(editor, cells);
    const targets = cells.map((cell) => ({ cell, path: editor.api.findPath(cell), ...getCellIndices(editor, cell) }));

    for (const { cell, path, row, col } of targets) {
        if (!path) continue;
        const bottom = row + (cell.rowSpan ?? 1) - 1;
        const right = col + (cell.colSpan ?? 1) - 1;
        const sides: Side[] =
            choice === 'all'
                ? ['top', 'right', 'bottom', 'left']
                : choice === 'outer'
                  ? [
                        ...(row === bounds.minRow ? ['top' as const] : []),
                        ...(right === bounds.maxCol ? ['right' as const] : []),
                        ...(bottom === bounds.maxRow ? ['bottom' as const] : []),
                        ...(col === bounds.minCol ? ['left' as const] : []),
                    ]
                  : [choice];
        for (const side of sides) {
            if (
                choice !== 'all' &&
                choice !== 'outer' &&
                ((side === 'top' && row !== bounds.minRow) ||
                    (side === 'bottom' && bottom !== bounds.maxRow) ||
                    (side === 'left' && col !== bounds.minCol) ||
                    (side === 'right' && right !== bounds.maxCol))
            )
                continue;
            const neighbor =
                side === 'top' && row > 0
                    ? getTopTableCell(editor, { at: path })
                    : side === 'left' && col > 0
                      ? getLeftTableCell(editor, { at: path })
                      : undefined;
            const targetPath = neighbor?.[1] ?? path;
            const targetSide = neighbor ? (side === 'top' ? 'bottom' : 'right') : side;
            setBorderSize(editor, size, { at: targetPath, border: targetSide });
        }
    }
}

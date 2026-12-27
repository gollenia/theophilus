import type { RepeaterField, RepeaterRow } from '../views/table/repeater.ts';

export const operations = ['scale', 'multiply', 'divide', 'add', 'subtract'] as const;
export type Operation = (typeof operations)[number];

export function calculateRows(
    rows: RepeaterRow[],
    field: RepeaterField,
    operation: Operation,
    operand: number,
    target = operand,
): RepeaterRow[] | null {
    if (
        field.type !== 'number' ||
        !Number.isFinite(operand) ||
        (operation === 'divide' && operand === 0) ||
        (operation === 'scale' && (operand <= 0 || !Number.isFinite(target) || target <= 0))
    )
        return null;
    if (operation === 'scale' && target === operand) return rows;
    const result: RepeaterRow[] = [];
    for (const row of rows) {
        const original = row[field.key];
        if (typeof original !== 'number') {
            result.push(row);
            continue;
        }
        const value =
            operation === 'scale'
                ? (original * target) / operand
                : operation === 'multiply'
                  ? original * operand
                  : operation === 'divide'
                    ? original / operand
                    : operation === 'add'
                      ? original + operand
                      : original - operand;
        if (!Number.isFinite(value)) return null;
        result.push({ ...row, [field.key]: Number(value.toPrecision(10)) });
    }
    return result;
}

export function projectLines(rows: string[][]) {
    return rows
        .map((row) =>
            row
                .map((cell) => cell.trim())
                .filter(Boolean)
                .join(' · '),
        )
        .filter(Boolean);
}

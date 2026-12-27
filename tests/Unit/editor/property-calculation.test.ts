import assert from 'node:assert/strict';
import { test } from 'node:test';
import { calculateRows, projectLines } from '../../../resources/js/components/editor/property-calculation.ts';
import { formatFormulaValue } from '../../../resources/js/components/views/table/propertyFormatting.ts';
import { fieldUnit } from '../../../resources/js/components/views/table/repeater.ts';

const amount = { key: 'qty', label: 'Amount', type: 'number' as const, variable_unit: true };
const rows = [
    { name: 'A', qty: 125, _unit_qty: 'g', price: 5 },
    { name: 'B', qty: 1, _unit_qty: 'EL', price: 3 },
];

test('scales only the selected quantity and exports the displayed units in order', () => {
    const result = calculateRows(rows, amount, 'scale', 4, 6);
    assert.ok(result);
    assert.deepEqual(
        result.map((r) => r.qty),
        [187.5, 1.5],
    );
    assert.deepEqual(
        result.map((r) => r.price),
        [5, 3],
    );
    assert.deepEqual(
        rows.map((r) => r.qty),
        [125, 1],
    );
    assert.equal(calculateRows(rows, amount, 'scale', 4, 4), rows);
    const lines = projectLines(
        result.map((r) => [String(r.name), '', formatFormulaValue(r.qty, fieldUnit(amount, r), undefined, 'de-DE')]),
    );
    assert.deepEqual(lines, ['A · 187,5 g', 'B · 1,5 EL']);
});
test('uses the row as left operand and handles zero and missing cells', () => {
    for (const [operation, expected] of [
        ['add', 7],
        ['subtract', 3],
        ['multiply', 10],
        ['divide', 2.5],
    ] as const) {
        const result = calculateRows([{ qty: 5 }, { qty: null }, {}], amount, operation, 2);
        assert.deepEqual(result, [{ qty: expected }, { qty: null }, {}]);
    }
    assert.equal(calculateRows([{ qty: 0 }], amount, 'add', 2)?.[0].qty, 2);
    assert.equal(calculateRows(rows, amount, 'divide', 0), null);
    assert.equal(calculateRows(rows, amount, 'scale', 0, 2), null);
    assert.equal(calculateRows(rows, amount, 'scale', 4, -1), null);
    assert.equal(calculateRows(rows, amount, 'add', NaN), null);
    assert.deepEqual(projectLines([['', ' '], ['A'], ['A']]), ['A', 'A']);
});

import assert from 'node:assert/strict';
import test from 'node:test';
import { formatNumber } from '../../../resources/js/components/views/table/propertyFormatting.ts';
import {
    calculate,
    fieldUnit,
    fieldValue,
    move,
    normalizeRow,
    previewUnit,
    type RepeaterField,
    summarize,
} from '../../../resources/js/components/views/table/repeater.ts';

const weight: RepeaterField = { type: 'number', label: 'Weight', key: 'weight' };
const volume: RepeaterField = {
    type: 'formula',
    label: 'Volume',
    key: 'volume',
    unit: 'kg',
    decimal_places: 2,
    instructions: ['*', 'weight', 'reps'],
};
const rows = [
    { weight: 100, reps: 12 },
    { weight: 110, reps: 10 },
    { weight: 110, reps: 8 },
];

test('row arithmetic uses live inputs and respects the parsed expression tree', () => {
    assert.equal(fieldValue(volume, { weight: '100', reps: '12', volume: 42 }), 1200);
    assert.equal(calculate(['/', ['-', 0, ['+', 'weight', 1]], 'reps'], rows[2]), -111 / 8);
    assert.equal(calculate(['/', 'weight', 'reps'], { weight: 1, reps: 0 }), null);
    assert.equal(fieldValue(volume, { weight: 100, reps: '' }), null);
    assert.equal(fieldValue(volume, { weight: 100 }), null);
    assert.equal(fieldValue(volume, { weight: 0, reps: 3 }), 0);
});

test('preview aggregates ignore missing data and format only after calculation', () => {
    const data = [...rows, { weight: 9 }];
    assert.equal(summarize(data, volume, 'avg'), 1060);
    assert.equal(summarize(data, weight, 'max'), 110);
    assert.equal(summarize(data, volume, 'min'), 880);
    assert.equal(summarize([], volume, 'sum'), null);
    const total = summarize(data, volume, 'sum');
    assert.equal(total, 3180);
    assert.equal(formatNumber(total, 2, volume.unit, 'de-DE'), '3.180,00 kg');
    assert.equal(formatNumber(total, 2, volume.unit, 'en-US'), '3,180.00 kg');
});

test('first and last follow row order and keep false and zero', () => {
    const reordered = move(rows, 0, 2);
    assert.equal(summarize(reordered, weight, 'first'), 110);
    assert.equal(summarize(reordered, weight, 'last'), 100);
    assert.equal(summarize([{}, { weight: 0 }, {}], weight, 'first'), 0);
    for (const [type, value] of [
        ['boolean', false],
        ['date', '2026-03-01'],
        ['select', 'A'],
        ['text', 'B'],
    ] as const) {
        assert.equal(summarize([{ a: null }, { a: value }, {}], { type, label: 'A', key: 'a' }, 'last'), value);
    }
});

test('saving a draft normalizes number input and never writes calculated fields or mutates the original', () => {
    const fields: RepeaterField[] = [weight, volume, { key: 'done', type: 'boolean', label: 'Done' }];
    const original = { weight: 110, done: true };
    const draft = { ...original, weight: '0', done: false, volume: 22 };
    assert.deepEqual(normalizeRow(fields, draft), { weight: 0, done: false });
    assert.deepEqual(original, { weight: 110, done: true });
    assert.deepEqual(normalizeRow(fields, { weight: '', volume: 1 }), {});
});

test('moving an entry respects both list boundaries and preserves the original rows', () => {
    assert.equal(move(rows, 0, -1), rows);
    assert.equal(move(rows, 2, 1), rows);
    assert.deepEqual(move(rows, 1, -1), [rows[1], rows[0], rows[2]]);
    assert.deepEqual(move(rows, 1, 1), [rows[0], rows[2], rows[1]]);
    assert.deepEqual(
        rows.map((row) => row.reps),
        [12, 10, 8],
    );
});

test('row units stay with the number, including zero, without affecting arithmetic', () => {
    const quantity = { ...weight, variable_unit: true };
    const first = normalizeRow([quantity], { weight: '0', _unit_weight: ' g ' });
    assert.deepEqual(first, { weight: 0, _unit_weight: 'g' });
    assert.equal(fieldUnit(quantity, first), 'g');
    assert.equal(fieldUnit({ ...weight, unit: 'kg' }, {}), 'kg');
    assert.deepEqual(normalizeRow([quantity], { weight: '', _unit_weight: 'g' }), {});
    const mixed = [{}, first, { weight: 3, _unit_weight: 'EL' }];
    assert.equal(previewUnit(mixed, quantity, 'first'), 'g');
    assert.equal(previewUnit(mixed, quantity, 'last'), 'EL');
    assert.equal(previewUnit(mixed, quantity, 'sum'), undefined);
    assert.equal(previewUnit([first, first], quantity, 'sum'), 'g');
    assert.equal(fieldValue(volume, { ...mixed[2], reps: 2 }), 6);
});

import assert from 'node:assert/strict';
import test from 'node:test';
import { formulaReferences } from '../../../resources/js/components/views/table/formulaReferences.ts';
import type { RepeaterField } from '../../../resources/js/components/views/table/repeater.ts';

const fields: RepeaterField[] = [
    { key: 'f_a', label: 'Start', type: 'number' },
    { key: 'f_ab', label: 'Ziel', type: 'number' },
];
test('decorates only complete known field keys, including repeats', () => {
    const expression = 'f_ab - f_a + f_abc + f_a';
    assert.deepEqual(
        formulaReferences(expression, { fields }).map(({ from, to, label }) => [expression.slice(from, to), label]),
        [
            ['f_ab', 'Ziel'],
            ['f_a', 'Start'],
            ['f_a', 'Start'],
        ],
    );
});
test('preserves string literals and resolves nested fields against the referenced property', () => {
    const properties = [
        { id: 2, type: 'number' as const, name: 'Preis', options: [] },
        { id: 12, type: 'repeater' as const, name: 'Route', options: [], configuration: { fields } },
    ];
    const expression = `"prop(2)" ~ has_value(2) ? prop(2) : row_sum(12, "f_ab - f_a") + prop(5)`;
    assert.deepEqual(
        formulaReferences(expression, { properties }).map(({ from, to, label }) => [expression.slice(from, to), label]),
        [
            ['2', 'Preis'],
            ['prop(2)', 'Preis'],
            ['12', 'Route'],
            ['f_ab', 'Ziel'],
            ['f_a', 'Start'],
        ],
    );
});

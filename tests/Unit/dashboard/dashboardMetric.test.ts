import assert from 'node:assert/strict';
import test from 'node:test';
import { metricValue } from '../../../resources/js/components/dashboard/widgets/metric/metric.ts';
import type { CollectionEntry, CollectionProperty } from '../../../resources/js/components/views/table/types.ts';

const properties: CollectionProperty[] = [
    { id: 1, name: 'Strecke', type: 'number', options: [] },
    { id: 2, name: 'Dauer', type: 'formula', options: [] },
];
const entries: CollectionEntry[] = ['-2.5', '0', '10', null, '  '].map((value, i) => ({
    id: i + 1,
    title: 'Tour',
    outgoing_relations: [],
    property_values: [{ property_id: 1, value_number: value, value_text: null, value_boolean: null, value_date: null, options: [] }],
    formula_results: { 2: { value: [true, 0, '5.5', 'Text', 99][i], error: i === 4 ? 'Fehler' : null } },
}));

test('metrics count entries and aggregate numeric values including zero and negatives', () => {
    assert.equal(metricValue(entries, properties, { aggregation: 'count' }), 5);
    for (const [aggregation, expected] of [['sum', 7.5], ['avg', 2.5], ['min', -2.5], ['max', 10]] as const) {
        assert.equal(metricValue(entries, properties, { aggregation, property_id: 1 }), expected);
    }
    assert.equal(metricValue(entries, properties, { aggregation: 'avg', property_id: 2 }), 2.75);
});

test('filters apply before aggregation and missing values are distinct from a measured zero', () => {
    const filters = [{ field: '1', operator: '>=', value: '0' }];
    assert.equal(metricValue(entries, properties, { aggregation: 'count', filters }), 2);
    assert.equal(metricValue(entries, properties, { aggregation: 'avg', property_id: 1, filters }), 5);
    assert.equal(metricValue([entries[1]], properties, { aggregation: 'sum', property_id: 1 }), 0);
    assert.equal(metricValue([], properties, { aggregation: 'count' }), 0);
    assert.equal(metricValue([], properties, { aggregation: 'sum', property_id: 1 }), null);
});

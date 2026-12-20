import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sortCardEntries } from '../../../resources/js/components/views/cards/sortCardEntries.ts';
import type { CollectionEntry, CollectionProperty } from '../../../resources/js/components/views/table/types.ts';

const property: CollectionProperty = { id: 1, name: 'Zahl', type: 'number', options: [] };
function entry(id: number, value: number | string | null): CollectionEntry {
    return { id, title: `${id}`, outgoing_relations: [], property_values: [{ property_id: 1, value_number: value, value_text: null, value_date: null, value_boolean: null, options: [] }] };
}

test('sorts cards numerically without changing the original order or moving empty values to the front', () => {
    const entries = [entry(1, '10'), entry(2, null), entry(3, '2'), entry(4, 0)];
    assert.deepEqual(sortCardEntries(entries, [property], [{ property_id: 1, direction: 'asc' }]).map((item) => item.id), [4, 3, 1, 2]);
    assert.deepEqual(sortCardEntries(entries, [property], [{ property_id: 1, direction: 'desc' }]).map((item) => item.id), [1, 3, 4, 2]);
    assert.deepEqual(entries.map((item) => item.id), [1, 2, 3, 4]);
});

test('keeps the current order if saved sorting refers to a removed property', () => {
    const entries = [entry(1, 3), entry(2, 2)];
    assert.deepEqual(sortCardEntries(entries, [property], [{ property_id: 5, direction: 'asc' }]), entries);
});

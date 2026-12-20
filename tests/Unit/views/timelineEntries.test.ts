import { test } from 'node:test';
import assert from 'node:assert/strict';
import { orderTimelineEntries } from '../../../resources/js/components/views/timeline/timelineEntries.ts';
import type { CollectionEntry, CollectionProperty } from '../../../resources/js/components/views/table/types.ts';

function entry(id: number, value: string | number | null, type: 'date' | 'number'): CollectionEntry {
    return { id, title: String(id), outgoing_relations: [], property_values: [{ property_id: 1, value_text: null, value_number: type === 'number' ? value : null, value_date: type === 'date' ? value as string | null : null, value_boolean: null, options: [] }] };
}

test('orders number values numerically, including zero and negatives, and separates missing values', () => {
    const property: CollectionProperty = { id: 1, name: 'Zahl', type: 'number', options: [] };
    const entries = [entry(1, '12', 'number'), entry(2, null, 'number'), entry(3, 0, 'number'), entry(4, '-2', 'number'), entry(5, '2', 'number')];
    const result = orderTimelineEntries(entries, property);
    assert.deepEqual(result.dated.map(({ entry }) => entry.id), [4, 3, 5, 1]);
    assert.deepEqual(result.missing.map((item) => item.id), [2]);
    assert.deepEqual(entries.map((item) => item.id), [1, 2, 3, 4, 5]);
});

test('orders dates chronologically and uses ids for equal dates', () => {
    const property: CollectionProperty = { id: 1, name: 'Datum', type: 'date', options: [] };
    const result = orderTimelineEntries([entry(3, '2026-02-01T00:00:00Z', 'date'), entry(2, '2025-11-01', 'date'), entry(1, '2025-11-01', 'date'), entry(4, null, 'date')], property);
    assert.deepEqual(result.dated.map(({ entry }) => entry.id), [1, 2, 3]);
    assert.deepEqual(result.missing.map((item) => item.id), [4]);
});

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { groupMapLocations } from '../../../resources/js/components/views/map/mapLocations.ts';
import type { CollectionEntry } from '../../../resources/js/components/views/table/types.ts';

function entry(id: number, latitude: string | number | null, longitude: string | number | null): CollectionEntry {
    return { id, title: `${id}`, outgoing_relations: [], property_values: [{ property_id: 1, latitude, longitude, value_text: `Ort ${id}`, value_number: null, value_date: null, value_boolean: null, options: [] }] };
}

test('groups matching coordinates and keeps zero coordinates', () => {
    const result = groupMapLocations([entry(1, '0.000', '0'), entry(2, 0, 0), entry(3, 48.2, 16.37)], 1);
    assert.equal(result.locations.length, 2);
    assert.deepEqual(result.locations[0].entries.map(({ entry }) => entry.id), [1, 2]);
    assert.equal(result.locations[0].latitude, 0);
    assert.equal(result.missing.length, 0);
});

test('separates missing and invalid coordinates without confusing other properties', () => {
    const wrong = entry(5, 48, 16);
    wrong.property_values[0].property_id = 2;
    const result = groupMapLocations([entry(1, null, 0), entry(2, '', 0), entry(3, 91, 0), entry(4, 0, 'invalid'), wrong], 1);
    assert.deepEqual(result.missing.map((item) => item.id), [1, 2, 3, 4, 5]);
    assert.deepEqual(result.locations, []);
});

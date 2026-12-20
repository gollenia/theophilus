import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
    chartPieData,
    pieSettingsError,
    pieSettingsForSave,
} from '../../../resources/js/components/dashboard/widgets/chart/chartPieData.ts';
import type { CollectionEntry, CollectionProperty } from '../../../resources/js/components/views/table/types.ts';

const properties: CollectionProperty[] = [{ id: 1, name: 'Höhe', type: 'number', options: [] }];
const entry = (id: number, height: number | null): CollectionEntry => ({
    id,
    title: `Berg ${id}`,
    outgoing_relations: [],
    property_values:
        height === null
            ? []
            : [
                  {
                      property_id: 1,
                      value_number: height,
                      value_text: null,
                      value_boolean: null,
                      value_date: null,
                      options: [],
                  },
              ],
});
const entries = [entry(1, 999), entry(2, 1000), entry(3, 1999.9), entry(4, 2000), entry(5, 3000), entry(6, null)];
const ranges = {
    mode: 'ranges' as const,
    range_property_id: 1,
    ranges: [
        { id: 'r1', label: '1000er', min: 1000, max: 2000 },
        { id: 'r2', label: '2000er', min: 2000, max: 3000 },
        { id: 'r3', label: '3000er', min: 3000, max: null },
    ],
    slices: [],
};

test('range slices count inclusive lower and exclusive upper bounds and omit missing values', () => {
    assert.deepEqual(chartPieData(entries, properties, ranges, []), [
        { name: '1000er', series0: 2 },
        { name: '2000er', series0: 1 },
        { name: '3000er', series0: 1 },
    ]);
    assert.equal(pieSettingsError(ranges, properties), null);
});

test('custom slices apply independent conditions after global filters', () => {
    const pie = {
        mode: 'custom' as const,
        range_property_id: null,
        ranges: [],
        slices: [
            { id: 's1', label: 'Ab 1000', filters: [{ field: '1', operator: '>=', value: '1000' }] },
            { id: 's2', label: 'Ab 3000', filters: [{ field: '1', operator: '>=', value: '3000' }] },
        ],
    };
    assert.deepEqual(chartPieData(entries, properties, pie, [{ field: '1', operator: '<', value: '3000' }]), [
        { name: 'Ab 1000', series0: 3 },
        { name: 'Ab 3000', series0: 0 },
    ]);
    assert.equal(pieSettingsError(pie, properties), null);
});

test('incomplete ranges and custom slices cannot be saved', () => {
    assert.ok(
        pieSettingsError({ ...ranges, ranges: [{ id: 'r4', label: 'Ungültig', min: 2000, max: 1000 }] }, properties),
    );
    assert.ok(
        pieSettingsError(
            { mode: 'custom', range_property_id: null, ranges: [], slices: [{ id: 's3', label: 'Leer', filters: [] }] },
            properties,
        ),
    );
    assert.ok(pieSettingsError({ ...ranges, range_property_id: 42 }, properties));
});

test('unfinished inactive slices do not block another mode and valid drafts are retained', () => {
    const pie = {
        ...ranges,
        slices: [
            { id: 's1', label: 'Fertig', filters: [{ field: '1', operator: '>=', value: '1000' }] },
            { id: 's2', label: 'Unfertig', filters: [] },
        ],
    };
    const saved = pieSettingsForSave(pie, properties, true);
    assert.deepEqual(
        saved.slices.map((slice) => slice.label),
        ['Fertig'],
    );
    assert.equal(pieSettingsError(saved, properties), null);
    const active = pieSettingsForSave({ ...pie, mode: 'custom' }, properties, true);
    assert.ok(pieSettingsError(active, properties));
});

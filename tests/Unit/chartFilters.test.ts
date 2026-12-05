import assert from 'node:assert/strict';
import { test } from 'node:test';
import { matchesChartFilters } from '../../resources/js/components/dashboard/chartFilters.ts';
import type {
    CollectionEntry,
    CollectionProperty,
    PropertyValue,
} from '../../resources/js/components/views/table/types.ts';

const properties = [
    { id: 1, name: 'Name', type: 'text', options: [] },
    { id: 2, name: 'Höhe', type: 'number', options: [] },
    { id: 3, name: 'Datum', type: 'date', options: [] },
    { id: 4, name: 'Erledigt', type: 'boolean', options: [] },
    { id: 5, name: 'Status', type: 'select', options: [] },
] satisfies CollectionProperty[];
const value = (property_id: number, patch: Partial<PropertyValue>): PropertyValue => ({
    property_id,
    value_text: null,
    value_number: null,
    value_boolean: null,
    value_date: null,
    options: [],
    ...patch,
});
const entry: CollectionEntry = {
    id: 1,
    title: 'Tour',
    outgoing_relations: [],
    property_values: [
        value(1, { value_text: 'Bergtour' }),
        value(2, { value_number: '1200' }),
        value(3, { value_date: '2025-03-01' }),
        value(4, { value_boolean: false }),
        value(5, { options: [{ id: 7, label: 'Offen', position: 0 }] }),
    ],
};

test('all chart filters match raw values before aggregation', () => {
    assert.equal(
        matchesChartFilters(entry, properties, [
            { field: '1', operator: 'contains', value: 'BERG' },
            { field: '2', operator: '>=', value: '1000' },
            { field: '3', operator: '>', value: '2024-12-31' },
            { field: '4', operator: '=', value: 'false' },
            { field: '5', operator: '=', value: '7' },
        ]),
        true,
    );
    assert.equal(matchesChartFilters(entry, properties, [{ field: '2', operator: '<', value: '1000' }]), false);
    assert.equal(matchesChartFilters(entry, properties, [{ field: '6', operator: '!=', value: 'x' }]), false);
    assert.equal(matchesChartFilters(entry, properties, []), true);
});

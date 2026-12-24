import type { ChartSettings } from '../../../resources/js/components/dashboard/widgets/chart/chartData.ts';
import { repeaterPoints } from '../../../resources/js/components/dashboard/widgets/chart/repeaterChart.ts';
import assert from 'node:assert/strict';
import test from 'node:test';
import { aggregate } from '../../../resources/js/components/dashboard/widgets/aggregation.ts';
import {
    chartMeasurements,
    measurementId,
    measurementValues,
} from '../../../resources/js/components/dashboard/widgets/chart/chartMeasurements.ts';
import type { CollectionEntry, CollectionProperty } from '../../../resources/js/components/views/table/types.ts';

const property: CollectionProperty = {
    id: 12,
    name: 'Sets',
    type: 'repeater',
    options: [],
    configuration: {
        fields: [
            { key: 'weight', type: 'number', label: 'Weight' },
            { key: 'reps', type: 'number', label: 'Repetitions' },
            { key: 'volume', type: 'formula', label: 'Volume', instructions: ['*', 'weight', 'reps'], unit: 'kg' },
            { key: 'comment', type: 'text', label: 'Notes' },
        ],
        preview: { field: 'weight', mode: 'last', unit: 'kg' },
    },
};
const options = chartMeasurements([property]);
const entry = (rows: unknown[]): CollectionEntry => ({
    id: 1,
    title: 'Training',
    outgoing_relations: [],
    property_values: [
        {
            property_id: 12,
            value_text: JSON.stringify(rows),
            value_number: null,
            value_date: null,
            value_boolean: null,
            options: [],
        },
    ],
});
test('chart choices identify numeric repeater fields by stable keys and retain units', () => {
    assert.deepEqual(
        options.map((s) => s.value),
        ['12:weight', '12:reps', '12:volume'],
    );
    assert.equal(options[0].unit, 'kg');
    assert.equal(options[2].unit, 'kg');
    assert.equal(options[2].value, measurementId({ property_id: 12, repeater_field: 'volume' }));
    assert.equal(measurementId({ property_id: 12 }), '12');
});
test('chart groups aggregate individual measurements and calculated rows across sessions', () => {
    const entries = [
        entry([
            { weight: 100, reps: 12 },
            { weight: 110, reps: 10 },
        ]),
        entry([{ weight: 110, reps: 8 }]),
        entry([]),
    ];
    const weights = entries.flatMap((e) => measurementValues(e, options[0]));
    assert.equal(aggregate(weights, 'max'), 110);
    assert.equal(aggregate(weights, 'avg'), 320 / 3);
    assert.equal(
        aggregate(
            entries.flatMap((e) => measurementValues(e, options[2])),
            'sum',
        ),
        3180,
    );
    assert.deepEqual(measurementValues(entry([{ weight: 0, reps: 1 }, { weight: 5 }]), options[2]), [0]);
    assert.deepEqual(measurementValues(entry([]), options[0]), []);
});

test('identical field keys in different repeaters keep their own values and units', () => {
    const source = (id: number, name: string, unit: string): CollectionProperty => ({
        id,
        name,
        type: 'repeater',
        options: [],
        configuration: {
            fields: [{ type: 'number', key: 'amount', label: 'Amount' }],
            preview: { field: 'amount', mode: 'sum', unit },
        },
    });
    const sources = chartMeasurements([source(21, 'Ingredients', 'g'), source(36, 'Ascent', 'm')]);
    const item = entry([]);
    item.property_values = [21, 36].map((property_id, index) => ({
        ...item.property_values[0],
        property_id,
        value_text: JSON.stringify([{ amount: index ? 850 : 5 }]),
    }));
    assert.deepEqual(
        sources.map((s) => [s.value, s.label, s.unit, measurementValues(item, s)]),
        [
            ['21:amount', 'Ingredients › Amount', 'g', [5]],
            ['36:amount', 'Ascent › Amount', 'm', [850]],
        ],
    );
});

test('row charts keep duplicate dates, zeros and formulas separate and sort before limiting', () => {
    const settings: ChartSettings = {
        chart_type: 'line', orientation: 'vertical', category: { property_id: 12, entry_id: 1, repeater_field: 'day', date_interval: null },
        series: [
            { property_id: 12, repeater_field: 'weight', label: null, aggregation: 'sum' },
            { property_id: 12, repeater_field: 'volume', label: null, aggregation: 'sum' },
        ],
        sort: { by: 'category', direction: 'asc' }, limit: null, show_grid: true, show_legend: true,
    };
    const source: CollectionProperty = { ...property, configuration: {
        fields: [...(property.configuration?.fields ?? []), { key: 'day', type: 'date', label: 'Date' }],
    }};
    const data = [
        { ...entry([{ day: '2020-01-01', weight: 99 }]), id: 2 },
        entry([
            { day: '2027-01-01', weight: 3, reps: 2 },
            { day: '2026-12-31', weight: 0 },
            { day: '2026-12-31', weight: 4, reps: 3 },
            { day: '2026-12-30' },
            { weight: 10 },
        ]),
    ];
    const points = () => repeaterPoints(data, source, settings, (_, value) => String(value).split('-').reverse().join('.'), 'de');
    assert.deepEqual(points(), [
        { name: '31.12.2026', series0: 0 },
        { name: '31.12.2026', series0: 4, series1: 12 },
        { name: '01.01.2027', series0: 3, series1: 6 },
    ]);
    settings.limit = 1;
    assert.equal(points()[0].series0, 0);
    settings.limit = null;
    settings.category.repeater_field = null;
    assert.deepEqual(points().map(point => point.name), ['1', '2', '3', '5']);
    settings.category.entry_id = 55;
    assert.deepEqual(points(), []);
});

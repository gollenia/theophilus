import assert from 'node:assert/strict';
import test from 'node:test';
import { collectionSource, previewFields } from '../../../resources/js/components/dashboard/dashboardSources.ts';
import type { Widget } from '../../../resources/js/components/dashboard/dashboardTypes.ts';

test('dashboard preview selects the union of active fields only within its collection', () => {
    const widgets = [
        { type: 'collection_table', collection_id: 1, property_ids: [2, 3] },
        { type: 'countdown', countdown: { source: 'google', property_id: 8 }, collection_id: 1 },
        {
            type: 'chart',
            collection_id: 1,
            chart: {
                category: { property_id: 4 },
                series: [{ property_id: 2, filters: [{ field: '5' }] }],
                pie: { range_property_id: 6, slices: [{ filters: [{ field: '7' }] }] },
            },
        },
        { type: 'metric', collection_id: 2, metric: { property_id: 9 } },
    ] as Widget[];
    assert.equal(previewFields(widgets, 1), '2,3,4,5,6,7');
    assert.equal(previewFields(widgets, 2), '9');
    assert.equal(collectionSource(widgets[1]), undefined);
});

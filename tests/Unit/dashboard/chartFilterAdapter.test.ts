import assert from 'node:assert/strict';
import { test } from 'node:test';
import { chartFiltersFromQuery, chartFiltersToQuery } from '../../../resources/js/components/dashboard/widgets/chart/chartFilterAdapter.ts';

test('existing chart filters retain their meaning when edited with ReUI', () => {
    const filters = [
        { id: 'first', field: '7', operator: '>=', value: '3000' },
        { id: 'second', field: '2', operator: 'contains', value: 'Predigt' },
        { id: 'third', field: '3', operator: '=', value: 'false' },
    ];
    assert.deepEqual(chartFiltersFromQuery(chartFiltersToQuery(filters)), filters);
});

test('unfinished rules and zero values are preserved for validation', () => {
    const query = chartFiltersToQuery([{ field: '1', operator: '', value: '' }]);
    assert.deepEqual(chartFiltersFromQuery(query), [{ id: 'saved-0', field: '1', operator: '', value: '' }]);
    const rule = query.rules[0];
    if (rule.type === 'rule') rule.value = 0;
    assert.equal(chartFiltersFromQuery(query)[0].value, '0');
});

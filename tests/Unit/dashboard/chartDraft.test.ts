import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { ChartSettings } from '../../../resources/js/components/dashboard/widgets/chart/chartData';
import { prepareChart } from '../../../resources/js/components/dashboard/widgets/chart/chartDraft.ts';

const settings: ChartSettings = {
    chart_type: 'line',
    orientation: 'vertical',
    category: { property_id: null, date_interval: null },
    series: [{ aggregation: 'count', property_id: null, label: null }],
    sort: { by: 'category', direction: 'asc' },
    show_grid: true,
    show_legend: true,
    limit: null,
};

test('the inspector validates chart and series filters before saving', () => {
    const filters = [{ field: '1', operator: 'eq', value: '' }];
    assert.equal(prepareChart({ ...settings, filters }, []).error, 'invalidFilters');
    assert.equal(
        prepareChart({ ...settings, series: [{ ...settings.series[0], filters }] }, []).error,
        'invalidFilters',
    );
    assert.equal(prepareChart(settings, []).error, null);
});

test('the inspector validates the active numeric settings', () => {
    for (const limit of [0, 5.5, 101])
        assert.equal(prepareChart({ ...settings, limit }, []).error, 'invalidChartLimit');
    const gauge = { ...settings, chart_type: 'gauge' as const };
    for (const gauge_max of [0, -1, 1_000_000_001]) {
        assert.equal(prepareChart({ ...gauge, gauge_max }, []).error, 'invalidGaugeMax');
    }
    assert.equal(prepareChart({ ...gauge, gauge_max: 100 }, []).error, null);
});

test('incomplete pie settings are rejected for pies and cleaned for other charts without mutating the draft', () => {
    const pie: ChartSettings['pie'] = { mode: 'custom', slices: [], ranges: [], range_property_id: null };
    assert.equal(prepareChart({ ...settings, chart_type: 'pie', pie }, []).error, 'needSlice');
    const result = prepareChart({ ...settings, pie }, []);
    assert.equal(result.error, null);
    assert.equal(result.chart.pie?.mode, 'property');
    assert.equal(pie.mode, 'custom');
});

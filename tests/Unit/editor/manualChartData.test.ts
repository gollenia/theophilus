import assert from 'node:assert/strict';
import { test } from 'node:test';
import { manualChartData } from '../../../resources/js/components/editor/manual-chart-data.ts';
import type { ChartSettings } from '../../../resources/js/components/dashboard/widgets/chart/chartData.ts';

test('maps manually entered rows and series to chart data without aggregating categories', () => {
    const settings = { chart_type: 'bar', series: [] } as unknown as ChartSettings;
    const chart = manualChartData({
        columns: [{ id: 'a', label: 'Umsatz' }, { id: 'b', label: 'Kosten' }],
        rows: [{ id: '1', name: 'Januar', a: '12.5', b: '-3' }, { id: '2', name: 'Januar', a: '', b: '4' }],
    }, settings);
    assert.deepEqual(chart.data, [{ name: 'Januar', series0: 12.5, series1: -3 }, { name: 'Januar', series0: 0, series1: 4 }]);
    assert.deepEqual(chart.settings.series.map((series) => series.label), ['Umsatz', 'Kosten']);
});

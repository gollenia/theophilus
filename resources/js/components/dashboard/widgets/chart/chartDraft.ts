import type { CollectionProperty } from '../../../views/table/types';
import type { ChartSettings } from './chartData';
import { pieSettingsError, pieSettingsForSave, validChartFilters } from './chartPieData.ts';

export function prepareChart(
    settings: ChartSettings,
    properties: CollectionProperty[],
): {
    chart: ChartSettings;
    error: ReturnType<typeof pieSettingsError> | 'invalidGaugeMax' | 'invalidChartLimit' | 'invalidFilters';
} {
    const activePie = settings.chart_type === 'pie';
    const pie = settings.pie && pieSettingsForSave(settings.pie, properties, activePie);
    const groups = [
        settings.filters ?? [],
        ...settings.series.map((series) => series.filters ?? []),
        ...(pie?.slices.map((slice) => slice.filters) ?? []),
    ];
    const chart = pie ? { ...settings, pie } : { ...settings };
    if (
        chart.gauge_max !== undefined &&
        (!Number.isFinite(chart.gauge_max) || chart.gauge_max <= 0 || chart.gauge_max > 1_000_000_000)
    ) {
        if (chart.chart_type === 'gauge') return { chart, error: 'invalidGaugeMax' };
        delete chart.gauge_max;
    }
    if (chart.limit != null && (!Number.isInteger(chart.limit) || chart.limit < 1 || chart.limit > 100)) {
        if (chart.chart_type !== 'gauge') return { chart, error: 'invalidChartLimit' };
        chart.limit = null;
    }
    if (groups.some((filters) => !validChartFilters(filters, properties))) {
        return { chart, error: 'invalidFilters' };
    }
    return { chart, error: activePie && pie ? pieSettingsError(pie, properties) : null };
}

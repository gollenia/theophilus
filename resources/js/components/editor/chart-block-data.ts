import type { TFunction } from 'i18next';
import { type ChartSettings, defaultChartSettings } from '@/components/dashboard/widgets/chart/chartData';
import type { ManualChartData } from './manual-chart-data';

export { type ChartColumn, type ChartRow, type ManualChartData, manualChartData } from './manual-chart-data';
export function getChartSettings(value: unknown): ChartSettings {
    return value && typeof value === 'object' && 'series' in value ? (value as ChartSettings) : defaultChartSettings;
}

export function getManualChartData(value: unknown, t: TFunction<'dashboard'>): ManualChartData {
    if (
        value &&
        typeof value === 'object' &&
        'columns' in value &&
        'rows' in value &&
        Array.isArray(value.columns) &&
        Array.isArray(value.rows)
    )
        return value as ManualChartData;
    return {
        columns: [{ id: 'value', label: t('value') }],
        rows: [
            { id: 'first', name: t('exampleA'), value: '12' },
            { id: 'second', name: t('exampleB'), value: '20' },
        ],
    };
}

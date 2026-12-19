import { type ChartSettings, defaultChartSettings } from '@/components/dashboard/widgets/chart/chartData';
import type { ManualChartData } from './manual-chart-data';

export { type ChartColumn, type ChartRow, type ManualChartData, manualChartData } from './manual-chart-data';
export const initialManualChartData: ManualChartData = {
    columns: [{ id: 'value', label: 'Wert' }],
    rows: [
        { id: 'first', name: 'Beispiel A', value: '12' },
        { id: 'second', name: 'Beispiel B', value: '20' },
    ],
};

export function getChartSettings(value: unknown): ChartSettings {
    return value && typeof value === 'object' && 'series' in value ? (value as ChartSettings) : defaultChartSettings;
}

export function getManualChartData(value: unknown): ManualChartData {
    if (
        value &&
        typeof value === 'object' &&
        'columns' in value &&
        'rows' in value &&
        Array.isArray(value.columns) &&
        Array.isArray(value.rows)
    )
        return value as ManualChartData;
    return initialManualChartData;
}

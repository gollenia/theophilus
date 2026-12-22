import type { ChartSettings } from '@/components/dashboard/widgets/chart/chartData';
import de from '../../locales/de/dashboard.json' with { type: 'json' };

export type ChartColumn = { id: string; label: string };
export type ChartRow = { id: string; name: string; [key: string]: string };
export type ManualChartData = { columns: ChartColumn[]; rows: ChartRow[] };

export function manualChartData(
    data: ManualChartData,
    settings: ChartSettings,
    labels: Pick<typeof de, 'value' | 'unnamed'> = de,
) {
    return {
        data: data.rows.map((row) => {
            const result: Record<string, string | number> = { name: row.name || labels.unnamed };
            data.columns.forEach((column, index) => {
                result[`series${index}`] = Number(row[column.id] || 0);
            });
            return result;
        }),
        settings: {
            ...settings,
            series: data.columns.map((column) => ({
                property_id: null,
                aggregation: 'sum' as const,
                label: column.label || labels.value,
            })),
        },
    };
}

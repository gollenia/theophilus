import type { ChartSettings } from '@/components/dashboard/widgets/chart/chartData';

export type ChartColumn = { id: string; label: string };
export type ChartRow = { id: string; name: string; [key: string]: string };
export type ManualChartData = { columns: ChartColumn[]; rows: ChartRow[] };

export function manualChartData(data: ManualChartData, settings: ChartSettings) {
    return {
        data: data.rows.map((row) => {
            const result: Record<string, string | number> = { name: row.name || 'Ohne Bezeichnung' };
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
                label: column.label || 'Wert',
            })),
        },
    };
}

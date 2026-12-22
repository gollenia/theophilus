import { useTranslation } from 'react-i18next';
import { Bar, BarChart, BarXAxis, BarYAxis, ChartTooltip, Grid } from '@/components/ui/charts';
import { ChartLegend, chartSeries } from './ChartLegend';
import type { ChartSettings } from './chartData';

export function DashboardBarChart({
    data,
    settings,
}: {
    data: Record<string, string | number>[];
    settings: ChartSettings;
}) {
    const { t: tDash } = useTranslation('dashboard');

    const series = chartSeries(settings, tDash);
    return (
        <div className="flex min-h-0 w-full flex-1 flex-col overflow-hidden">
            <BarChart
                ariaLabel={settings.orientation === 'horizontal' ? tDash('barChart') : tDash('columnChart')}
                data={data}
                xDataKey="name"
                orientation={settings.orientation}
                className="min-h-0 w-full flex-1"
                style={{ height: 0, aspectRatio: 'unset' }}
                margin={{ top: 12, right: 12, bottom: 28, left: settings.orientation === 'horizontal' ? 80 : 40 }}
            >
                {settings.show_grid && <Grid horizontal vertical />}
                {series.map((item) => (
                    <Bar key={item.key} dataKey={item.key} label={item.label} fill={item.color} />
                ))}
                <BarXAxis />
                <BarYAxis />
                <ChartTooltip />
            </BarChart>
            {settings.show_legend && <ChartLegend series={series} />}
        </div>
    );
}

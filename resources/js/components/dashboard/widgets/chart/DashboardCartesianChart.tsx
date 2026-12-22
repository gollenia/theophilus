import { useTranslation } from 'react-i18next';
import { Area, AreaChart, ChartTooltip, Grid, Line, LineChart, XAxis, YAxis } from '@/components/ui/charts';
import { ChartLegend, chartSeries } from './ChartLegend';
import type { ChartSettings } from './chartData';

export function DashboardCartesianChart({
    data,
    settings,
    kind,
}: {
    data: Record<string, string | number>[];
    settings: ChartSettings;
    kind: 'line' | 'area';
}) {
    const { t: tDash } = useTranslation('dashboard');

    // The chart kit uses a time axis; evenly spaced timestamps preserve the order of arbitrary categories.
    const points = data.map((point, index) => ({ ...point, chartPosition: new Date(index * 86400000) }));
    const labels = data.map((point) => String(point.name));
    const series = chartSeries(settings, tDash);
    const Chart = kind === 'area' ? AreaChart : LineChart;
    return (
        <div className="flex min-h-0 w-full flex-1 flex-col overflow-hidden">
            <Chart
                ariaLabel={kind === 'area' ? tDash('areaChart') : tDash('lineChart')}
                data={points}
                xDataKey="chartPosition"
                className="min-h-0 w-full flex-1"
                style={{ height: 0, aspectRatio: 'unset' }}
                margin={{ top: 12, right: 12, bottom: 28, left: 40 }}
            >
                {settings.show_grid && <Grid horizontal />}
                {series.map((item) =>
                    kind === 'area' ? (
                        <Area
                            key={item.key}
                            dataKey={item.key}
                            label={item.label}
                            stroke={item.color}
                            fill={item.color}
                            fillOpacity={0.25}
                        />
                    ) : (
                        <Line key={item.key} dataKey={item.key} label={item.label} stroke={item.color} />
                    ),
                )}
                <XAxis labels={labels} />
                <YAxis />
                <ChartTooltip
                    dateLabels={labels}
                    content={({ point }) => (
                        <div className="rounded-md border bg-popover p-2 text-xs text-popover-foreground shadow-md">
                            <p className="font-medium">{String(point.name)}</p>
                            {series.map((item) => (
                                <p key={item.key}>
                                    <span style={{ color: item.color }}>●</span> {item.label}:{' '}
                                    {String(point[item.key] ?? '')}
                                </p>
                            ))}
                        </div>
                    )}
                />
            </Chart>
            {settings.show_legend && <ChartLegend series={series} />}
        </div>
    );
}

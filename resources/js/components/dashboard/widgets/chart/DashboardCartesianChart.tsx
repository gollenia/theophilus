import { curveLinear } from 'd3-shape';
import { useTranslation } from 'react-i18next';
import { Area, AreaChart, ChartTooltip, Grid, Line, LineChart, XAxis, YAxis } from '@/components/ui/charts';
import { resolveFloatingYDomain } from '@/components/ui/charts/core/cartesian/y-domain-utils';
import { useFormatters } from '@/i18n';
import { ChartLegend, chartSeries } from './ChartLegend';
import type { ChartSettings } from './chartData';

export function DashboardCartesianChart({
    unit,
    data,
    settings,
    kind,
}: {
    data: Record<string, string | number>[];
    unit?: string | null;
    settings: ChartSettings;
    kind: 'line' | 'area';
}) {
    const { t: tDash } = useTranslation('dashboard');

    const { region } = useFormatters();
    const numbers = new Intl.NumberFormat(region, { maximumSignificantDigits: 8 });
    const format = (value: number) => (unit ? `${numbers.format(value)} ${unit}` : numbers.format(value));
    // The chart kit uses a time axis; evenly spaced timestamps preserve the order of arbitrary categories.
    const points = data.map((point, index) => ({ ...point, chartPosition: new Date(index * 86400000) }));
    const labels = data.map((point) => String(point.name));
    const series = chartSeries(settings, tDash);
    const measured = Boolean(unit || settings.category.entry_id);
    const Chart = kind === 'area' ? AreaChart : LineChart;
    return (
        <div className="flex min-h-0 w-full flex-1 flex-col overflow-hidden">
            <Chart
                ariaLabel={kind === 'area' ? tDash('areaChart') : tDash('lineChart')}
                data={points}
                xDataKey="chartPosition"
                yDomains={
                    unit
                        ? {
                              left: resolveFloatingYDomain(
                                  data,
                                  series.map((item) => item.key),
                              ),
                          }
                        : undefined
                }
                className="min-h-0 w-full flex-1"
                style={{ height: 0, aspectRatio: 'unset' }}
                margin={{ top: 12, right: unit ? 40 : 12, bottom: 28, left: unit ? 68 : 40 }}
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
                        <Line
                            curve={measured ? curveLinear : undefined}
                            showMarkers={measured && data.length <= 40}
                            markers={{ strokeWidth: 0 }}
                            fadeEdges={measured ? false : undefined}
                            key={item.key}
                            dataKey={item.key}
                            label={item.label}
                            stroke={item.color}
                        />
                    ),
                )}
                <XAxis labels={labels} />
                <YAxis formatValue={unit ? format : undefined} />
                <ChartTooltip
                    dateLabels={labels}
                    content={({ point }) => (
                        <div className="rounded-md border border-neutral-300 bg-popover p-2 text-xs text-popover-foreground shadow-md dark:border-border">
                            <p className="font-medium">{String(point.name)}</p>
                            {series.map((item) => (
                                <p key={item.key}>
                                    <span style={{ color: item.color }}>●</span> {item.label}:{' '}
                                    {typeof point[item.key] === 'number'
                                        ? format(Number(point[item.key]))
                                        : String(point[item.key] ?? '')}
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

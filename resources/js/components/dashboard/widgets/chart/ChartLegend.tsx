import type { TFunction } from 'i18next';
import type { ChartSettings } from './chartData';

export const chartColors = ['#2563eb', '#16a34a', '#f59e0b', '#a855f7', '#ef4444'];

export function chartSeries(settings: ChartSettings, tDash: TFunction<'dashboard'>) {
    return settings.series.map((item, index) => ({
        key: `series${index}`,
        label: item.label || tDash('seriesShort', { n: index + 1 }),
        color: chartColors[index % chartColors.length],
    }));
}

export function ChartLegend({ series }: { series: ReturnType<typeof chartSeries> }) {
    return (
        <div className="flex flex-wrap justify-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
            {series.map((item) => (
                <span key={item.key} className="flex items-center gap-1">
                    <span aria-hidden="true" className="size-2 rounded-full" style={{ backgroundColor: item.color }} />
                    {item.label}
                </span>
            ))}
        </div>
    );
}

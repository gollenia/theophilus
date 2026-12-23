import { useTranslation } from 'react-i18next';
import type { CollectionProperty } from '@/components/views/table/types';
import type { ChartSettings } from './chartData';
import { chartMeasurements, measurementId } from './chartMeasurements';
import { DashboardAreaChart } from './DashboardAreaChart';
import { DashboardBarChart } from './DashboardBarChart';
import { DashboardGaugeChart } from './DashboardGaugeChart';
import { DashboardLineChart } from './DashboardLineChart';
import { DashboardPieChart } from './DashboardPieChart';

export function DashboardChart({
    properties,
    settings,
    data,
}: {
    properties?: CollectionProperty[];
    settings: ChartSettings;
    data: Record<string, string | number>[];
}) {
    const { t: tDash } = useTranslation('dashboard');

    if (data.length === 0) return <p className="p-4 text-sm text-muted-foreground">{tDash('noData')}</p>;
    if (settings.chart_type === 'pie' && !data.some((point) => Number(point.series0) > 0))
        return <p className="p-4 text-sm text-muted-foreground">{tDash('positiveRequired')}</p>;
    const sources = chartMeasurements(properties ?? []);
    const series = settings.series.map((item) => ({
        ...item,
        label:
            item.label ??
            (item.aggregation === 'count'
                ? tDash('count')
                : (sources.find((s) => s.value === measurementId(item))?.label ?? null)),
    }));
    const labeled = { ...settings, series };
    if (settings.chart_type === 'line') {
        const units = settings.series.map((series) =>
            series.aggregation === 'count' ? null : sources.find((s) => s.value === measurementId(series))?.unit,
        );
        const unit = units.every((value) => value === units[0]) ? units[0] : null;
        return <DashboardLineChart settings={labeled} data={data} unit={unit} />;
    }
    if (settings.chart_type === 'bar') return <DashboardBarChart settings={labeled} data={data} />;
    if (settings.chart_type === 'area') return <DashboardAreaChart settings={labeled} data={data} />;
    if (settings.chart_type === 'gauge')
        return <DashboardGaugeChart settings={labeled} value={Number(data[0].series0)} />;
    return <DashboardPieChart settings={labeled} data={data} />;
}

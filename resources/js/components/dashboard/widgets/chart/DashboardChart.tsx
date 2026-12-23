import { useTranslation } from 'react-i18next';
import type { CollectionProperty } from '@/components/views/table/types';
import type { ChartSettings } from './chartData';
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
    if (settings.chart_type === 'line') {
        const units = settings.series.map((series) =>
            series.aggregation === 'count'
                ? null
                : properties?.find((p) => p.id === series.property_id)?.configuration?.unit,
        );
        const unit = units.every((value) => value === units[0]) ? units[0] : null;
        return <DashboardLineChart settings={settings} data={data} unit={unit} />;
    }
    if (settings.chart_type === 'bar') return <DashboardBarChart settings={settings} data={data} />;
    if (settings.chart_type === 'area') return <DashboardAreaChart settings={settings} data={data} />;
    if (settings.chart_type === 'gauge')
        return <DashboardGaugeChart settings={settings} value={Number(data[0].series0)} />;
    return <DashboardPieChart settings={settings} data={data} />;
}

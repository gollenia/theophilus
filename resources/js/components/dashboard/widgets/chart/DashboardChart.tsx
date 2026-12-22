import { useTranslation } from 'react-i18next';
import type { ChartSettings } from './chartData';
import { DashboardAreaChart } from './DashboardAreaChart';
import { DashboardBarChart } from './DashboardBarChart';
import { DashboardGaugeChart } from './DashboardGaugeChart';
import { DashboardLineChart } from './DashboardLineChart';
import { DashboardPieChart } from './DashboardPieChart';

export function DashboardChart({
    settings,
    data,
}: {
    settings: ChartSettings;
    data: Record<string, string | number>[];
}) {
    const { t: tDash } = useTranslation('dashboard');

    if (data.length === 0) return <p className="p-4 text-sm text-muted-foreground">{tDash('noData')}</p>;
    if (settings.chart_type === 'pie' && !data.some((point) => Number(point.series0) > 0))
        return <p className="p-4 text-sm text-muted-foreground">{tDash('positiveRequired')}</p>;
    if (settings.chart_type === 'line') return <DashboardLineChart settings={settings} data={data} />;
    if (settings.chart_type === 'bar') return <DashboardBarChart settings={settings} data={data} />;
    if (settings.chart_type === 'area') return <DashboardAreaChart settings={settings} data={data} />;
    if (settings.chart_type === 'gauge')
        return <DashboardGaugeChart settings={settings} value={Number(data[0].series0)} />;
    return <DashboardPieChart settings={settings} data={data} />;
}

import type { ChartSettings } from './chartData';
import { DashboardCartesianChart } from './DashboardCartesianChart';

export function DashboardAreaChart({
    data,
    settings,
}: {
    data: Record<string, string | number>[];
    settings: ChartSettings;
}) {
    return <DashboardCartesianChart data={data} settings={settings} kind="area" />;
}

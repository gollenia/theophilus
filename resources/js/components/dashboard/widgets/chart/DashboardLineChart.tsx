import type { ChartSettings } from './chartData';
import { DashboardCartesianChart } from './DashboardCartesianChart';

export function DashboardLineChart({
    unit,
    data,
    settings,
}: {
    data: Record<string, string | number>[];
    unit?: string | null;
    settings: ChartSettings;
}) {
    return <DashboardCartesianChart data={data} settings={settings} kind="line" unit={unit} />;
}

import { type ChartSettings, chartData } from '@/components/dashboard/widgets/chart/chartData';
import { DashboardChart } from '@/components/dashboard/widgets/chart/DashboardChart';
import { type ManualChartData, manualChartData } from '@/components/editor/chart-block-data';
import { useChartCollection } from '@/components/editor/chart-collection';

export function ChartBlockPreview({
    workspace,
    source,
    collectionId,
    settings,
    manual,
}: {
    workspace?: string;
    source: 'manual' | 'collection';
    collectionId: number | null;
    settings: ChartSettings;
    manual: ManualChartData;
}) {
    const collection = useChartCollection(workspace, source === 'collection' ? collectionId : null);
    if (source === 'collection' && !collectionId)
        return <p className="text-sm text-muted-foreground">Wähle im Inspektor eine Sammlung aus.</p>;
    if (source === 'collection' && (!workspace || collection.error))
        return (
            <p role="alert" className="text-sm text-destructive">
                Die Sammlung ist nicht verfügbar oder du hast keinen Zugriff.
            </p>
        );
    if (source === 'collection' && !collection.data)
        return (
            <p role="status" data-print-loading className="text-sm text-muted-foreground">
                Diagrammdaten werden geladen …
            </p>
        );
    const chart =
        source === 'collection' && collection.data
            ? { data: chartData(collection.data.entries, collection.data.properties, settings), settings }
            : manualChartData(manual, settings);
    return (
        <div className="flex h-80 w-full min-w-0 flex-col">
            <DashboardChart data={chart.data} settings={chart.settings} />
        </div>
    );
}

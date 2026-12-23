import { useTranslation } from 'react-i18next';
import { type ChartSettings, chartData } from '@/components/dashboard/widgets/chart/chartData';
import { DashboardChart } from '@/components/dashboard/widgets/chart/DashboardChart';
import { type ManualChartData, manualChartData } from '@/components/editor/chart-block-data';
import { useChartCollection } from '@/components/editor/chart-collection';
import { usePropertyFormatters } from '@/components/views/table/usePropertyFormatters';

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
    const formats = usePropertyFormatters();
    const { t: tDashboard } = useTranslation('dashboard');
    const { t: tEditor } = useTranslation('editor');

    const collection = useChartCollection(workspace, source === 'collection' ? collectionId : null);
    if (source === 'collection' && !collectionId)
        return <p className="text-sm text-muted-foreground">{tEditor('selectACollectionInTheInspector')}</p>;
    if (source === 'collection' && (!workspace || collection.error))
        return (
            <p role="alert" className="text-sm text-destructive">
                {tEditor('collectionAccessDenied')}
            </p>
        );
    if (source === 'collection' && !collection.data)
        return (
            <p role="status" data-print-loading className="text-sm text-muted-foreground">
                {tEditor('loadingChartData')}
            </p>
        );
    const chart =
        source === 'collection' && collection.data
            ? { data: chartData(collection.data.entries, collection.data.properties, settings, formats), settings }
            : manualChartData(manual, settings, { value: tDashboard('value'), unnamed: tDashboard('unnamed') });
    return (
        <div className="flex h-80 w-full min-w-0 flex-col">
            <DashboardChart
                properties={source === 'collection' ? collection.data?.properties : undefined}
                data={chart.data}
                settings={chart.settings}
            />
        </div>
    );
}

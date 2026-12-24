import i18n from 'i18next';
import { useTranslation } from 'react-i18next';
import { usePropertyFormatters } from '@/components/views/table/usePropertyFormatters';
import type { DashboardTable } from '../../DashboardWidgetContent';
import { type ChartSettings, chartData } from './chartData';
import { prepareChart } from './chartDraft';
import { DashboardChart } from './DashboardChart';

export function ChartWidget({
    table,
    settings,
    loading,
}: {
    table?: DashboardTable;
    settings?: ChartSettings;
    loading: boolean;
}) {
    const { t } = useTranslation('dashboard');
    const formats = usePropertyFormatters();
    if (!table || !settings)
        return <p className="text-sm text-muted-foreground">{t(loading ? 'loadingData' : 'collectionMissing')}</p>;
    const { chart, error } = prepareChart(settings, table.properties);
    if (error) return <p className="text-sm text-muted-foreground">{t('incomplete')}</p>;
    return (
        <DashboardChart
            properties={table.properties}
            settings={chart}
            data={chartData(table.entries, table.properties, chart, formats)}
        />
    );
}

export const chartWidgetHeader = {
    get defaultTitle() {
        return i18n.t('dashboard:chart');
    },
    divider: false,
};

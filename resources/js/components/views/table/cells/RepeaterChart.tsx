import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ChartChoice } from '@/components/dashboard/widgets/chart/ChartChoice';
import { chartData, defaultChartSettings } from '@/components/dashboard/widgets/chart/chartData';
import { DashboardChart } from '@/components/dashboard/widgets/chart/DashboardChart';
import { RepeaterAxis } from '@/components/dashboard/widgets/chart/RepeaterAxis';
import { repeaterSettings } from '@/components/dashboard/widgets/chart/repeaterChart';
import { numericField } from '../repeater';
import type { CollectionEntry, CollectionProperty } from '../types';
import { usePropertyFormatters } from '../usePropertyFormatters';

export default function RepeaterChart({ entry, property }: { entry: CollectionEntry; property: CollectionProperty }) {
    const { t } = useTranslation('dashboard');
    const formats = usePropertyFormatters();
    const [settings, setSettings] = useState(() =>
        repeaterSettings({ ...defaultChartSettings, chart_type: 'line' }, property, entry.id),
    );
    const series = settings.series[0];
    const fields = property.configuration?.fields ?? [];
    return (
        <div className="min-h-0 overflow-auto">
            <div className="grid min-w-0 gap-3 p-1 sm:grid-cols-2">
                <RepeaterAxis property={property} settings={settings} onChange={setSettings} />
                <ChartChoice
                    label={t('yAxis')}
                    value={series.repeater_field ?? ''}
                    options={fields.filter(numericField).map((field) => ({ value: field.key, label: field.label }))}
                    onChange={(value) => setSettings({ ...settings, series: [{ ...series, repeater_field: value }] })}
                />
            </div>
            <div className="flex h-72 min-w-0 flex-col pt-3">
                <DashboardChart
                    properties={[property]}
                    settings={settings}
                    data={chartData([entry], [property], settings, formats)}
                />
            </div>
        </div>
    );
}

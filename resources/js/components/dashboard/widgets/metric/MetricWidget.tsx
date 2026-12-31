import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { useFormatters } from '@/i18n';
import type { DashboardTable } from '../../DashboardWidgetContent';
import { aggregations } from '../aggregation';
import { type MetricSettings, metricValue } from './metric';

export function MetricWidget({ table, settings }: { table?: DashboardTable; settings?: MetricSettings }) {
    const { region } = useFormatters();
    const { t: tDash } = useTranslation('dashboard');

    const value = useMemo(() => {
        if (!table || !settings) return null;
        if (settings.aggregation === 'count' && !settings.filters?.length && table.count !== undefined)
            return table.count;
        return metricValue(table.entries, table.properties, settings);
    }, [table, settings]);
    if (!table || !settings) return <p className="text-sm text-muted-foreground">{tDash('collectionMissing')}</p>;
    const property = table.properties.find((item) => item.id === settings.property_id);
    if (
        (settings.aggregation !== 'count' && !property) ||
        settings.filters?.some((filter) => !table.properties.some((p) => String(p.id) === filter.field))
    ) {
        return <p className="text-sm text-muted-foreground">{tDash('missingField')}</p>;
    }
    return (
        <div className="@container my-auto space-y-1 text-center">
            <p className="break-words font-semibold text-[clamp(1.5rem,12cqi,3.75rem)] leading-tight tabular-nums">
                {value === null ? '–' : value.toLocaleString(region, { maximumFractionDigits: 3 })}
                {value !== null && settings.unit && (
                    <span className="ml-1.5 text-[0.55em] font-medium">{settings.unit}</span>
                )}
            </p>
            <p className="text-xs text-muted-foreground">
                {value === null
                    ? tDash('noNumbers')
                    : settings.aggregation === 'count'
                      ? tDash('entry', { count: value })
                      : `${tDash(aggregations[settings.aggregation])} · ${property?.name}`}
            </p>
        </div>
    );
}

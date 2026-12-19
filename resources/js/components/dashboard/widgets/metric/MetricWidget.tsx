import { useMemo } from 'react';
import type { DashboardTable } from '../../DashboardWidgetContent';
import { aggregations } from '../aggregation';
import { type MetricSettings, metricValue } from './metric';

const formatter = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 3 });

export function MetricWidget({ table, settings }: { table?: DashboardTable; settings?: MetricSettings }) {
    const value = useMemo(
        () => (table && settings ? metricValue(table.entries, table.properties, settings) : null),
        [table, settings],
    );
    if (!table || !settings) return <p className="text-sm text-muted-foreground">Sammlung nicht verfügbar.</p>;
    const property = table.properties.find((item) => item.id === settings.property_id);
    if (
        (settings.aggregation !== 'count' && !property) ||
        settings.filters?.some((filter) => !table.properties.some((p) => String(p.id) === filter.field))
    ) {
        return <p className="text-sm text-muted-foreground">Ein Feld fehlt. Prüfe die Kennzahl im Inspektor.</p>;
    }
    return (
        <div className="@container my-auto space-y-1 text-center">
            <p className="break-words font-semibold text-[clamp(1.5rem,12cqi,3.75rem)] leading-tight tabular-nums">
                {value === null ? '–' : formatter.format(value)}
                {value !== null && settings.unit && (
                    <span className="ml-1.5 text-[0.55em] font-medium">{settings.unit}</span>
                )}
            </p>
            <p className="text-xs text-muted-foreground">
                {value === null
                    ? 'Keine Zahlenwerte'
                    : settings.aggregation === 'count'
                      ? value === 1
                          ? 'Eintrag'
                          : 'Einträge'
                      : `${aggregations[settings.aggregation]} · ${property?.name}`}
            </p>
        </div>
    );
}

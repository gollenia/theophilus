import type { CollectionEntry, CollectionProperty } from '@/components/views/table/types';
import { usePropertyFormatters } from '@/components/views/table/usePropertyFormatters';
import type { Widget } from '../../dashboardTypes';

type Collection = { id: number; name: string; properties: CollectionProperty[] };
type Table = { properties: CollectionProperty[]; entries: CollectionEntry[] };

import { ChartDialog } from './ChartDialog';
import { chartData, defaultChartSettings } from './chartData';
import { DashboardChart } from './DashboardChart';
export function ChartWidget({
    widget,
    editing,
    dashboardCollections,
    dashboardTables,
    change,
}: {
    widget: Widget;
    editing: boolean;
    dashboardCollections: Collection[];
    dashboardTables: Record<string, Table>;
    change: (id: string, updates: Partial<Widget>) => void;
}) {
    const formats = usePropertyFormatters();
    return (
        <>
            {editing ? (
                <ChartDialog
                    initialCollectionId={widget.collection_id ?? dashboardCollections[0]?.id}
                    initialSettings={widget.chart ?? defaultChartSettings}
                    collections={dashboardCollections}
                    tables={dashboardTables}
                    onSave={(collection_id, chart) => change(widget.id, { collection_id, chart })}
                />
            ) : dashboardTables[String(widget.collection_id)] && widget.chart ? (
                <DashboardChart
                    settings={widget.chart}
                    data={chartData(
                        dashboardTables[String(widget.collection_id)].entries,
                        dashboardTables[String(widget.collection_id)].properties,
                        widget.chart,
                        formats,
                    )}
                />
            ) : (
                <p className="text-sm text-muted-foreground">Sammlung nicht verfügbar.</p>
            )}
        </>
    );
}

export const chartWidgetHeader = { defaultTitle: 'Diagramm', divider: false };

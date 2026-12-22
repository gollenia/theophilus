import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { Input } from '@/components/ui/input';
import type { DashboardCollection, DashboardTable } from '../../DashboardWidgetContent';
import { WidgetSelect } from '../../DashboardWidgetSelect';
import type { Widget } from '../../dashboardTypes';
import { type Aggregation, aggregations } from '../aggregation';
import { ChartFilterEditor } from '../chart/ChartFilterEditor';
import type { MetricSettings as Settings } from './metric';

export function MetricSettings({
    widget,
    collections,
    table,
    change,
}: {
    widget: Widget;
    collections: DashboardCollection[];
    table?: DashboardTable;
    change: (id: string, updates: Partial<Widget>) => void;
}) {
    const { t: tDash } = useTranslation('dashboard');

    const unitId = useId();
    const collection = collections.find((item) => item.id === widget.collection_id);
    const numeric = collection?.properties.filter((item) => item.type === 'number' || item.type === 'formula') ?? [];
    const settings = widget.metric ?? { aggregation: 'count' };
    function update(patch: Partial<Settings>) {
        change(widget.id, { metric: { ...settings, ...patch } });
    }
    return (
        <div className="space-y-4 text-sm">
            <div className="space-y-1">
                <p>{tDash('collection')}</p>
                <WidgetSelect
                    label={tDash('chooseCollection')}
                    value={collection ? String(collection.id) : ''}
                    options={collections.map((item) => ({
                        value: String(item.id),
                        label: item.workspace ? `${item.workspace.name} · ${item.name}` : item.name,
                    }))}
                    onChange={(value) =>
                        change(widget.id, { collection_id: Number(value), metric: { aggregation: 'count' } })
                    }
                />
            </div>
            {collection && (
                <>
                    <div className="space-y-1">
                        <p>{tDash('calculation')}</p>
                        <WidgetSelect
                            label={tDash('calculation')}
                            value={settings.aggregation}
                            options={Object.entries(aggregations)
                                .filter(([method]) => method === 'count' || numeric.length > 0)
                                .map(([value, label]) => ({ value, label: tDash(label) }))}
                            onChange={(value) =>
                                update({
                                    aggregation: value as Aggregation,
                                    property_id:
                                        value === 'count'
                                            ? null
                                            : (numeric.find((item) => item.id === settings.property_id)?.id ??
                                              numeric[0]?.id),
                                })
                            }
                        />
                        {!numeric.length && <p className="text-xs text-muted-foreground">{tDash('needField')}</p>}
                    </div>
                    {settings.aggregation !== 'count' && (
                        <div className="space-y-1">
                            <p>{tDash('value')}</p>
                            <WidgetSelect
                                label={tDash('value')}
                                value={String(settings.property_id ?? '')}
                                options={numeric.map((item) => ({ value: String(item.id), label: item.name }))}
                                onChange={(value) => update({ property_id: Number(value) })}
                            />
                        </div>
                    )}
                    <label htmlFor={unitId} className="block space-y-1">
                        <span>{tDash('unit')}</span>
                        <Input
                            id={unitId}
                            placeholder={tDash('unitHint')}
                            maxLength={24}
                            value={settings.unit ?? ''}
                            onChange={(event) => update({ unit: event.target.value })}
                        />
                    </label>
                    {table && (
                        <ChartFilterEditor
                            properties={table.properties}
                            filters={settings.filters ?? []}
                            onChange={(filters) => update({ filters })}
                        />
                    )}
                </>
            )}
        </div>
    );
}

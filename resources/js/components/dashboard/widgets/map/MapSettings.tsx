import { useTranslation } from 'react-i18next';
import { MapStyleSelect } from '@/components/map/MapStyleSelect';
import type { DashboardCollection, DashboardTable } from '../../DashboardWidgetContent';
import { WidgetSelect } from '../../DashboardWidgetSelect';
import type { Widget } from '../../dashboardTypes';
import { ChartFilterEditor } from '../chart/ChartFilterEditor';

export function locationFields(collection: DashboardCollection) {
    return collection.properties.filter((property) => property.type === 'location');
}

export function MapSettings({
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

    const available = collections.filter((item) => locationFields(item).length);
    const collection = available.find((item) => item.id === widget.collection_id);
    const settings = widget.map;
    if (!available.length) return <p>{tDash('addLocation')}</p>;
    return (
        <div className="space-y-4">
            <div className="space-y-1">
                <p>{tDash('collection')}</p>
                <WidgetSelect
                    label={tDash('chooseCollection')}
                    value={collection ? String(collection.id) : ''}
                    options={available.map((item) => ({
                        value: String(item.id),
                        label: item.workspace ? `${item.workspace.name} · ${item.name}` : item.name,
                    }))}
                    onChange={(value) => {
                        const next = available.find((item) => item.id === Number(value));
                        if (next)
                            change(widget.id, {
                                collection_id: next.id,
                                map: { property_id: locationFields(next)[0].id, style: settings?.style },
                            });
                    }}
                />
            </div>
            {collection && settings && (
                <>
                    <div className="space-y-1">
                        <p>{tDash('locationField')}</p>
                        <WidgetSelect
                            label={tDash('chooseLocation')}
                            value={String(settings.property_id)}
                            options={locationFields(collection).map((property) => ({
                                value: String(property.id),
                                label: property.name,
                            }))}
                            onChange={(value) =>
                                change(widget.id, { map: { ...settings, property_id: Number(value) } })
                            }
                        />
                    </div>
                    <div className="space-y-1">
                        <p>{tDash('mapStyle')}</p>
                        <MapStyleSelect
                            value={settings.style ?? 'street'}
                            onChange={(style) => change(widget.id, { map: { ...settings, style } })}
                        />
                    </div>
                    {table && (
                        <ChartFilterEditor
                            properties={table.properties}
                            filters={settings.filters ?? []}
                            onChange={(filters) => change(widget.id, { map: { ...settings, filters } })}
                        />
                    )}
                </>
            )}
        </div>
    );
}

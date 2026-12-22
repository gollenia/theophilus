import { useMemo, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { MapCanvas } from '@/components/map/MapCanvas';
import { CollectionMapMarkers } from '@/components/views/map/CollectionMapMarkers';
import { groupMapLocations } from '@/components/views/map/mapLocations';
import type { DashboardTable } from '../../DashboardWidgetContent';
import type { Widget } from '../../dashboardTypes';
import { matchesChartFilters } from '../chart/chartFilters';

export default function MapWidget({
    settings,
    table,
    workspace,
    editing,
}: {
    settings: Widget['map'];
    table?: DashboardTable;
    workspace?: { slug: string };
    editing: boolean;
}) {
    const { t: tDash } = useTranslation('dashboard');

    const skipNextFit = useRef(false);
    const locations = useMemo(() => {
        if (
            !table ||
            !settings ||
            !table.properties.some((p) => p.id === settings.property_id && p.type === 'location')
        )
            return null;
        const entries = table.entries.filter((entry) =>
            matchesChartFilters(entry, table.properties, settings.filters ?? []),
        );
        return groupMapLocations(entries, settings.property_id).locations;
    }, [settings, table]);
    if (!workspace || !locations)
        return <p className="p-4 text-sm text-muted-foreground">{tDash('locationMissing')}</p>;
    if (!locations.length) return <p className="p-4 text-sm text-muted-foreground">{tDash('noLocations')}</p>;
    return (
        <div inert={editing} className="relative isolate min-h-44 flex-1">
            <MapCanvas label={tDash('locations')} style={settings?.style ?? 'street'} fillContainer>
                {(map) => (
                    <CollectionMapMarkers
                        map={map}
                        locations={locations}
                        workspace={workspace}
                        placing={false}
                        skipNextFit={skipNextFit}
                    />
                )}
            </MapCanvas>
        </div>
    );
}

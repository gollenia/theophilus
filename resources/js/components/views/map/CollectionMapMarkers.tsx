import { Link } from '@inertiajs/react';
import { LngLatBounds, type Map as MapLibreMap } from 'maplibre-gl';
import { type RefObject, useEffect } from 'react';
import { MapMarker } from '@/components/map/MapMarker';
import { show as showArticle } from '@/routes/articles';
import type { MapLocation } from './mapLocations';

type Props = {
    map: MapLibreMap;
    locations: MapLocation[];
    workspace: { slug: string };
    placing: boolean;
    skipNextFit: RefObject<boolean>;
};

export function CollectionMapMarkers({ map, locations, workspace, placing, skipNextFit }: Props) {
    useEffect(() => {
        if (skipNextFit.current) {
            skipNextFit.current = false;
        } else if (locations.length === 1) {
            map.jumpTo({ center: [locations[0].longitude, locations[0].latitude], zoom: 12 });
        } else if (locations.length > 1) {
            const bounds = new LngLatBounds();
            for (const location of locations) bounds.extend([location.longitude, location.latitude]);
            map.fitBounds(bounds, { padding: 30, maxZoom: 12, duration: 0 });
        } else {
            map.jumpTo({ center: [16.37, 48.2], zoom: 3 });
        }
    }, [map, locations, skipNextFit]);

    return locations.map((location) => (
        <MapMarker
            key={`${location.latitude},${location.longitude}`}
            map={map}
            latitude={location.latitude}
            longitude={location.longitude}
            placing={placing}
            title={
                location.entries.length === 1
                    ? location.entries[0].entry.title || 'Unbenannt'
                    : `${location.entries.length} Einträge`
            }
        >
            <div className="space-y-2">
                {location.entries.map(({ entry, label }) => (
                    <div key={entry.id}>
                        <Link className="font-medium underline" href={showArticle.url({ workspace, article: entry })}>
                            {entry.title || 'Unbenannt'}
                        </Link>
                        {label && <div className="text-xs">{label}</div>}
                    </div>
                ))}
            </div>
        </MapMarker>
    ));
}

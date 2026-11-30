import { MapPin } from 'lucide-react';
import { Link, router } from '@inertiajs/react';
import { DivIcon, LatLngBounds } from 'leaflet';
import { useEffect, useMemo, useState } from 'react';
import { MapContainer, Marker, Popup, TileLayer, useMap } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import './mapLayers.css';
import ArticleIcon from '@/components/tree/ArticleIcon';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { show as showArticle } from '@/routes/articles';
import { show as showIcon } from '@/routes/articles/icon';
import { configure } from '@/routes/collections/map';
import { jsonRequest } from '../table/propertyValueApi';
import { PropertyChoicePopover } from '../PropertyChoicePopover';
import { ViewToolbarSlot } from '../ViewToolbarSlot';
import type { CollectionEntry, CollectionProperty } from '../table/types';
import { groupMapLocations, type MapLocation } from './mapLocations';
import { resolveMapLayer, type MapLayer } from './mapLayers';

const markerIcon = new DivIcon({ className: '', html: '<svg xmlns="http://www.w3.org/2000/svg" width="30" height="38" viewBox="0 0 30 38"><path fill="#2563eb" stroke="white" stroke-width="2" d="M15 1C7.5 1 2 6.6 2 14c0 9 13 22 13 22s13-13 13-22C28 6.6 22.5 1 15 1Z"/><circle cx="15" cy="14" r="4.5" fill="white"/></svg>', iconSize: [30, 38], iconAnchor: [15, 37], popupAnchor: [0, -35] });

function FitLocations({ locations }: { locations: MapLocation[] }) {
    const map = useMap();
    useEffect(() => {
        if (locations.length === 1) map.setView([locations[0].latitude, locations[0].longitude], 12);
        else if (locations.length > 1) map.fitBounds(new LatLngBounds(locations.map(({ latitude, longitude }) => [latitude, longitude])), { padding: [30, 30], maxZoom: 12 });
        else map.setView([48.2, 16.37], 3);
    }, [map, locations]);
    useEffect(() => {
        const observer = new ResizeObserver(() => map.invalidateSize({ pan: false }));
        observer.observe(map.getContainer());
        return () => observer.disconnect();
    }, [map]);
    return null;
}

type Props = { toolbarTarget: HTMLElement | null; workspace: { slug: string; role?: string }; collection: { id: number }; entries: CollectionEntry[]; properties: CollectionProperty[]; mapView: { settings: { property_id?: number } | null } | null };

export default function CollectionMapView({ toolbarTarget, workspace, collection, entries, properties, mapView }: Props) {
    const canEdit = workspace.role === 'owner' || workspace.role === 'editor';
    const locationProperties = properties.filter((property) => property.type === 'location');
    const property = locationProperties.find((item) => item.id === mapView?.settings?.property_id);
    const [pending, setPending] = useState(false);
    const [error, setError] = useState('');
    const layerStorageKey = `collection-map-layer:${workspace.slug}:${collection.id}`;
    const [layer, setLayer] = useState<MapLayer>(() => {
        try { return resolveMapLayer(window.localStorage.getItem(layerStorageKey)); } catch { return 'standard'; }
    });
    function changeLayer(value: string) {
        const next = resolveMapLayer(value);
        setLayer(next);
        try { window.localStorage.setItem(layerStorageKey, next); } catch { /* Keep the selection for the current visit. */ }
    }
    const grouped = useMemo(() => property ? groupMapLocations(entries, property.id) : null, [entries, property?.id]);
    async function configureProperty(id: string) {
        setPending(true); setError('');
        try { await jsonRequest(configure.url({ workspace, collection }), { property_id: Number(id) }); router.reload({ only: ['mapView'], onFinish: () => setPending(false) }); }
        catch { setError('Die Karteneinstellung konnte nicht gespeichert werden.'); setPending(false); }
    }
    return <div className="space-y-5">
        {canEdit && <ViewToolbarSlot target={toolbarTarget}><PropertyChoicePopover icon={MapPin} label="Orte aus Property" placeholder="Location-Property auswählen" emptyMessage="Keine Location-Property vorhanden." properties={locationProperties} selectedId={property?.id} pending={pending} onChange={(id) => void configureProperty(id)} /></ViewToolbarSlot>}
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        {!property || !grouped ? <p className="rounded-lg border border-dashed p-6 text-sm text-muted-foreground">{locationProperties.length ? (canEdit ? 'Wähle eine Location-Property für die Karte.' : 'Für die Karte wurde noch keine Location-Property ausgewählt.') : 'Für die Karte wird eine Location-Property benötigt. Erstelle sie in der Tabellenansicht.'}</p> : <>
            <div className="relative">
            <div className="absolute top-3 right-3 z-10 w-40"><Select value={layer} onValueChange={changeLayer}><SelectTrigger aria-label="Kartenstil" className="w-full bg-background shadow-sm"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="standard">Straßenkarte</SelectItem><SelectItem value="simple">Schlicht</SelectItem><SelectItem value="terrain">Terrain</SelectItem></SelectContent></Select></div>
            <MapContainer center={[48.2, 16.37]} zoom={3} scrollWheelZoom={false} className="relative z-0 h-[32rem] max-h-[70vh] min-h-72 w-full rounded-lg border" aria-label={`Karte: ${property.name}`}>
                {layer === 'terrain' ? <TileLayer key="terrain" url="https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png" maxNativeZoom={17} maxZoom={19} attribution='Kartendaten: &copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>-Mitwirkende, SRTM | Kartendarstellung: &copy; <a href="https://opentopomap.org/about">OpenTopoMap</a> (<a href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA</a>)' /> : <TileLayer key={layer} className={layer === 'simple' ? 'leaflet-simple-tiles' : undefined} url="https://tile.openstreetmap.org/{z}/{x}/{y}.png" maxZoom={19} attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>-Mitwirkende' />}
                <FitLocations locations={grouped.locations} />
                {grouped.locations.map((location) => <Marker key={`${location.latitude},${location.longitude}`} position={[location.latitude, location.longitude]} icon={markerIcon} title={location.entries.length === 1 ? location.entries[0].entry.title || 'Unbenannt' : `${location.entries.length} Einträge`}><Popup><div className="space-y-2">{location.entries.map(({ entry, label }) => <div key={entry.id}><Link className="font-medium underline" href={showArticle.url({ workspace, article: entry })}>{entry.title || 'Unbenannt'}</Link>{label && <div className="text-xs">{label}</div>}</div>)}</div></Popup></Marker>)}
            </MapContainer>
            </div>
            {grouped.locations.length === 0 && <p className="text-sm text-muted-foreground">Keine Einträge mit gültigen Koordinaten für „{property.name}“ vorhanden.</p>}
            {!!grouped.missing.length && <section className="space-y-2 border-t pt-4"><h3 className="text-sm font-medium text-muted-foreground">Ohne Ort · {grouped.missing.length}</h3><ul className="space-y-2">{grouped.missing.map((entry) => <li key={entry.id}><Link className="flex w-fit items-center gap-2 rounded-sm text-sm hover:underline focus-visible:outline-2 focus-visible:outline-ring" href={showArticle.url({ workspace, article: entry })}><ArticleIcon article={entry} uploadUrl={showIcon.url({ workspace, article: entry })} />{entry.title || 'Unbenannt'}</Link></li>)}</ul></section>}
        </>}
    </div>;
}

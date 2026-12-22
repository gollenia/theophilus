import { Link, router } from '@inertiajs/react';
import { MapPin, MapPinPlus } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { MapCanvas } from '@/components/map/MapCanvas';
import { MapStyleSelect } from '@/components/map/MapStyleSelect';
import { type MapStyle, resolveMapStyle } from '@/components/map/mapStyles';
import ArticleIcon from '@/components/tree/ArticleIcon';
import { Button } from '@/components/ui/button';
import { show as showArticle } from '@/routes/articles';
import { show as showIcon } from '@/routes/articles/icon';
import { store as storeEntry } from '@/routes/collections/entries';
import { configure } from '@/routes/collections/map';
import { PropertyChoicePopover } from '../PropertyChoicePopover';
import { jsonRequest } from '../table/propertyValueApi';
import type { CollectionEntry, CollectionProperty } from '../table/types';
import { ViewToolbarSlot } from '../ViewToolbarSlot';
import { CollectionMapMarkers } from './CollectionMapMarkers';
import { groupMapLocations } from './mapLocations';

type Props = {
    toolbarTarget: HTMLElement | null;
    workspace: { slug: string; role?: string | null };
    collection: { id: number; default_template_id?: number | null };
    entries: CollectionEntry[];
    properties: CollectionProperty[];
    mapView: { settings: { property_id?: number } | null } | null;
};

export default function CollectionMapView({
    toolbarTarget,
    workspace,
    collection,
    entries,
    properties,
    mapView,
}: Props) {
    const { t: tView } = useTranslation('collections');

    const canEdit = workspace.role === 'owner' || workspace.role === 'editor';
    const locationProperties = properties.filter((property) => property.type === 'location');
    const property = locationProperties.find((item) => item.id === mapView?.settings?.property_id);
    const [pending, setPending] = useState(false);
    const [error, setError] = useState('');
    const [placing, setPlacing] = useState(false);
    const [creating, setCreating] = useState(false);
    const creatingRef = useRef(false);
    const skipNextFit = useRef(false);
    // biome-ignore lint/correctness/useExhaustiveDependencies: Cancel placement when the selected location property changes.
    useEffect(() => {
        setPlacing(false);
    }, [property?.id]);
    useEffect(() => {
        if (!placing) return;
        function cancelPlacement(event: KeyboardEvent) {
            if (event.key === 'Escape' && !creatingRef.current) setPlacing(false);
        }
        window.addEventListener('keydown', cancelPlacement);
        return () => window.removeEventListener('keydown', cancelPlacement);
    }, [placing]);
    async function createAtPosition(position: { latitude: number; longitude: number }) {
        if (!property || creatingRef.current) return;
        creatingRef.current = true;
        setCreating(true);
        setError('');
        try {
            await jsonRequest(
                storeEntry.url({ workspace, collection }),
                {
                    location: { property_id: property.id, ...position },
                    template_id: collection.default_template_id ?? null,
                },
                'POST',
            );
            setPlacing(false);
            skipNextFit.current = true;
            router.reload({
                only: ['entries'],
                onFinish: () => {
                    creatingRef.current = false;
                    setCreating(false);
                },
            });
        } catch {
            setError(tView('mapCreateFailed'));
            creatingRef.current = false;
            setCreating(false);
        }
    }
    const layerStorageKey = `collection-map-layer:${workspace.slug}:${collection.id}`;
    const [layer, setLayer] = useState<MapStyle>(() => {
        try {
            return resolveMapStyle(window.localStorage.getItem(layerStorageKey));
        } catch {
            return 'street';
        }
    });
    function changeLayer(value: string) {
        const next = resolveMapStyle(value);
        setLayer(next);
        try {
            window.localStorage.setItem(layerStorageKey, next);
        } catch {
            /* Keep the selection for the current visit. */
        }
    }
    const propertyId = property?.id;
    const grouped = useMemo(
        () => (propertyId === undefined ? null : groupMapLocations(entries, propertyId)),
        [entries, propertyId],
    );
    async function configureProperty(id: string) {
        setPending(true);
        setError('');
        try {
            await jsonRequest(configure.url({ workspace, collection }), { property_id: Number(id) });
            router.reload({ only: ['mapView'], onFinish: () => setPending(false) });
        } catch {
            setError(tView('mapFailed'));
            setPending(false);
        }
    }
    return (
        <div className="space-y-5">
            {canEdit && (
                <ViewToolbarSlot target={toolbarTarget}>
                    <PropertyChoicePopover
                        icon={MapPin}
                        label={tView('placesFrom')}
                        placeholder={tView('chooseLocation')}
                        emptyMessage={tView('noLocationProperty')}
                        properties={locationProperties}
                        selectedId={property?.id}
                        pending={pending}
                        onChange={(id) => void configureProperty(id)}
                    />
                </ViewToolbarSlot>
            )}
            {error && (
                <p role="alert" className="text-sm text-destructive">
                    {error}
                </p>
            )}
            {!property || !grouped ? (
                <p className="rounded-lg border border-dashed p-6 text-sm text-muted-foreground">
                    {locationProperties.length
                        ? canEdit
                            ? tView('mapSetup')
                            : tView('mapEmpty')
                        : tView('mapMissing')}
                </p>
            ) : (
                <>
                    <div className="relative">
                        <div className="absolute top-3 right-3 z-10 flex items-center gap-2">
                            <MapStyleSelect value={layer} onChange={changeLayer} />
                            {canEdit && (
                                <Button
                                    type="button"
                                    size="icon"
                                    variant={placing ? 'default' : 'outline'}
                                    className="shadow-sm"
                                    disabled={creating}
                                    aria-pressed={placing}
                                    aria-label={placing ? tView('cancelPlacement') : tView('addToMap')}
                                    title={placing ? tView('cancelPlacement') : tView('addToMap')}
                                    onClick={() => {
                                        setError('');
                                        setPlacing((value) => !value);
                                    }}
                                >
                                    <MapPinPlus />
                                </Button>
                            )}
                        </div>
                        <MapCanvas
                            label={tView('mapLabel', { name: property.name })}
                            style={layer}
                            placing={placing}
                            onPlace={(position) => void createAtPosition(position)}
                            fillViewport
                        >
                            {(map) => (
                                <CollectionMapMarkers
                                    map={map}
                                    locations={grouped.locations}
                                    workspace={workspace}
                                    placing={placing}
                                    skipNextFit={skipNextFit}
                                />
                            )}
                        </MapCanvas>
                    </div>
                    {placing && (
                        <p className="text-sm text-muted-foreground" role="status">
                            {tView('placeHint')}
                        </p>
                    )}
                    {grouped.locations.length === 0 && (
                        <p className="text-sm text-muted-foreground">
                            {tView('noCoordinates', { name: property.name })}
                        </p>
                    )}
                    {!!grouped.missing.length && (
                        <section className="space-y-2 border-t pt-4">
                            <h3 className="text-sm font-medium text-muted-foreground">
                                {tView('noPlaces', { count: grouped.missing.length })}
                            </h3>
                            <ul className="space-y-2">
                                {grouped.missing.map((entry) => (
                                    <li key={entry.id}>
                                        <Link
                                            className="flex w-fit items-center gap-2 rounded-sm text-sm hover:underline focus-visible:outline-2 focus-visible:outline-ring"
                                            href={showArticle.url({ workspace, article: entry })}
                                        >
                                            <ArticleIcon
                                                article={entry}
                                                uploadUrl={showIcon.url({ workspace, article: entry })}
                                            />
                                            {entry.title || tView('unnamed')}
                                        </Link>
                                    </li>
                                ))}
                            </ul>
                        </section>
                    )}
                </>
            )}
        </div>
    );
}

import type { Map as MapLibreMap } from 'maplibre-gl';
import * as maplibregl from 'maplibre-gl';
import { useTranslation } from 'react-i18next';
import 'maplibre-gl/dist/maplibre-gl.css';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';
import { type ReactNode, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { type MapStyle, mapStyles } from './mapStyles';
import './map.css';

maplibregl.setWorkerUrl(workerUrl);

type Props = {
    label: string;
    style: MapStyle;
    placing?: boolean;
    onPlace?: (position: { latitude: number; longitude: number }) => void;
    fillViewport?: boolean;
    fillContainer?: boolean;
    children?: (map: MapLibreMap) => ReactNode;
};

export function MapCanvas({
    label,
    style,
    placing = false,
    onPlace,
    fillViewport = false,
    fillContainer = false,
    children,
}: Props) {
    const { t: tDash } = useTranslation('dashboard');

    const container = useRef<HTMLDivElement>(null);
    const [map, setMap] = useState<MapLibreMap | null>(null);
    const [error, setError] = useState(false);
    const initialStyle = useRef(style);
    const onPlaceRef = useRef(onPlace);
    onPlaceRef.current = onPlace;

    useEffect(() => {
        if (!container.current) return;
        let instance: MapLibreMap;
        try {
            instance = new maplibregl.Map({
                container: container.current,
                style: mapStyles[initialStyle.current].url,
                center: [16.37, 48.2],
                zoom: 3,
                attributionControl: { compact: false },
            });
        } catch {
            setError(true);
            return;
        }
        instance.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-left');
        setMap(instance);
        return () => {
            setMap(null);
            instance.remove();
        };
    }, []);

    useEffect(() => {
        if (map && style !== initialStyle.current) {
            map.setStyle(mapStyles[style].url);
            initialStyle.current = style;
        }
    }, [map, style]);

    useEffect(() => {
        if (!map) return;
        const element = map.getContainer();
        element.classList.toggle('map-placing', placing);
        function handleClick(event: maplibregl.MapMouseEvent) {
            if (!placing) return;
            const point = event.lngLat.wrap();
            onPlaceRef.current?.({ latitude: point.lat, longitude: point.lng });
        }
        map.on('click', handleClick);
        return () => {
            map.off('click', handleClick);
            element.classList.remove('map-placing');
        };
    }, [map, placing]);

    useLayoutEffect(() => {
        const element = container.current;
        if (!element || !fillViewport) return;
        function resize() {
            if (!element) return;
            element.style.height = `${Math.max(288, window.innerHeight - Math.max(0, element.getBoundingClientRect().top) - 24)}px`;
        }
        resize();
        window.addEventListener('resize', resize);
        return () => window.removeEventListener('resize', resize);
    }, [fillViewport]);

    useEffect(() => {
        if (!map) return;
        const observer = new ResizeObserver(() => map.resize());
        observer.observe(map.getContainer());
        return () => observer.disconnect();
    }, [map]);

    return (
        <div className={fillContainer ? 'absolute inset-0' : 'relative'}>
            <section
                ref={container}
                className={
                    fillContainer
                        ? 'relative h-full w-full overflow-hidden'
                        : 'relative h-72 min-h-72 w-full overflow-hidden rounded-lg border'
                }
                aria-label={label}
            />
            {error ? (
                <p
                    role="alert"
                    className="absolute inset-0 flex items-center justify-center bg-background p-4 text-sm text-muted-foreground"
                >
                    {tDash('mapError')}
                </p>
            ) : (
                <a
                    className="absolute bottom-2 left-2 z-10"
                    href="https://www.maptoolkit.org/"
                    target="_blank"
                    rel="noreferrer"
                >
                    <img
                        className="h-6 w-auto"
                        src="https://www.maptoolkit.org/assets/maptoolkit-attribution.png"
                        alt="Maptoolkit"
                    />
                </a>
            )}
            {map && children?.(map)}
        </div>
    );
}

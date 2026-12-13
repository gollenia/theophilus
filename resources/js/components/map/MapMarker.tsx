import { type Map as MapLibreMap, Marker, Popup } from 'maplibre-gl';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

type Props = {
    map: MapLibreMap;
    latitude: number;
    longitude: number;
    title: string;
    placing?: boolean;
    children: ReactNode;
};

export function MapMarker({ map, latitude, longitude, title, placing = false, children }: Props) {
    const [content] = useState(() => document.createElement('div'));
    const popupRef = useRef<Popup | null>(null);

    useEffect(() => {
        const element = document.createElement('button');
        element.type = 'button';
        element.title = title;
        element.setAttribute('aria-label', title);
        element.innerHTML =
            '<svg xmlns="http://www.w3.org/2000/svg" width="30" height="38" viewBox="0 0 30 38"><path class="fill-red-600" stroke="white" stroke-width="2" d="M15 1C7.5 1 2 6.6 2 14c0 9 13 22 13 22s13-13 13-22C28 6.6 22.5 1 15 1Z"/><circle cx="15" cy="14" r="4.5" fill="white"/></svg>';
        const popup = new Popup({ offset: 35 }).setDOMContent(content);
        popupRef.current = popup;
        const marker = new Marker({ element, anchor: 'bottom' })
            .setLngLat([longitude, latitude])
            .setPopup(popup)
            .addTo(map);
        return () => {
            marker.remove();
            popup.remove();
            popupRef.current = null;
        };
    }, [map, latitude, longitude, title, content]);

    useEffect(() => {
        if (placing) popupRef.current?.remove();
    }, [placing]);

    return createPortal(children, content);
}

import type { CollectionEntry } from '../table/types';

export interface MapLocation {
    latitude: number;
    longitude: number;
    entries: { entry: CollectionEntry; label: string }[];
}

export function groupMapLocations(
    entries: CollectionEntry[],
    propertyId: number,
): { locations: MapLocation[]; missing: CollectionEntry[] } {
    const grouped = new Map<string, MapLocation>();
    const missing: CollectionEntry[] = [];
    for (const entry of entries) {
        const value = entry.property_values.find((item) => item.property_id === propertyId);
        const latitude = value?.latitude;
        const longitude = value?.longitude;
        if (
            latitude == null ||
            longitude == null ||
            String(latitude).trim() === '' ||
            String(longitude).trim() === ''
        ) {
            missing.push(entry);
            continue;
        }
        const lat = Number(latitude);
        const lng = Number(longitude);
        if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
            missing.push(entry);
            continue;
        }
        const key = `${lat},${lng}`;
        const location = grouped.get(key) ?? { latitude: lat, longitude: lng, entries: [] };
        location.entries.push({ entry, label: value?.value_text ?? '' });
        grouped.set(key, location);
    }
    return { locations: [...grouped.values()], missing };
}

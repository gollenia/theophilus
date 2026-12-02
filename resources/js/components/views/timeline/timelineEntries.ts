import type { CollectionEntry, CollectionProperty } from '../table/types';

export function orderTimelineEntries(entries: CollectionEntry[], property: CollectionProperty) {
    const dated: { entry: CollectionEntry; value: string | number }[] = [];
    const missing: CollectionEntry[] = [];
    for (const entry of entries) {
        const stored = entry.property_values.find((value) => value.property_id === property.id);
        const raw = property.type === 'date' ? stored?.value_date?.slice(0, 10) : stored?.value_number;
        const value = property.type === 'number' && raw !== null && raw !== undefined && raw !== '' ? Number(raw) : raw;
        if (
            value === null ||
            value === undefined ||
            value === '' ||
            (typeof value === 'number' && !Number.isFinite(value))
        )
            missing.push(entry);
        else dated.push({ entry, value });
    }
    dated.sort(
        (a, b) =>
            (typeof a.value === 'number' && typeof b.value === 'number'
                ? a.value - b.value
                : String(a.value).localeCompare(String(b.value))) || a.entry.id - b.entry.id,
    );
    return { dated, missing };
}

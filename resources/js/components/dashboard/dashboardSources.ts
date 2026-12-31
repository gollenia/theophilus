import type { Widget } from './dashboardTypes';

export function collectionSource(widget?: Widget) {
    if (!widget || !['collection_table', 'chart', 'metric', 'map', 'countdown'].includes(widget.type)) return;
    if (widget.type === 'countdown' && widget.countdown?.source !== 'collection') return;
    return widget.collection_id;
}

// Shared tables need the union of visible fields, series, categories and filters.
export function previewFields(widgets: Widget[], id: number) {
    const ids = new Set<number>();
    function visit(settings: unknown) {
        if (!settings || typeof settings !== 'object') return;
        for (const [key, value] of Object.entries(settings)) {
            if (['property_id', 'range_property_id', 'field'].includes(key) && Number(value) > 0)
                ids.add(Number(value));
            else visit(value);
        }
    }
    for (const widget of widgets) {
        if (collectionSource(widget) !== id) continue;
        if (widget.type === 'collection_table') for (const field of widget.property_ids ?? []) ids.add(field);
        else if (
            widget.type === 'chart' ||
            widget.type === 'metric' ||
            widget.type === 'map' ||
            widget.type === 'countdown'
        )
            visit(widget[widget.type]);
    }
    return [...ids].sort((a, b) => a - b).join(',');
}

export async function dashboardRequest<T>(
    url: string | undefined,
    query: Record<string, string>,
    signal?: AbortSignal,
): Promise<T> {
    const target = new URL(url ?? window.location.href, window.location.href);
    target.search = '';
    for (const [key, value] of Object.entries(query)) target.searchParams.set(key, value);
    const response = await fetch(target, { headers: { Accept: 'application/json' }, cache: 'no-store', signal });
    if (!response.ok) throw new Error(String(response.status));
    return response.json();
}

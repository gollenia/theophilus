import { update as updateCell } from '@/routes/collections/cells';
import { store as storeOption } from '@/routes/collections/properties/options';
import type { CollectionEntry, CollectionProperty, LocationValue, PropertyOption } from './types';

type Context = { workspace: { slug: string }; collection: { id: number } };
type CellValue = string | number | boolean | null;

export function csrfHeaders(): HeadersInit {
    return {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        'X-CSRF-TOKEN': document.querySelector<HTMLMetaElement>('meta[name="csrf-token"]')?.content ?? '',
    };
}

export async function jsonRequest(url: string, data: unknown, method = 'PUT'): Promise<unknown> {
    const response = await fetch(url, { method, headers: csrfHeaders(), body: JSON.stringify(data) });
    if (!response.ok) {
        const body = await response.json().catch(() => null);
        throw new Error(
            body?.errors?.expression?.[0] ?? body?.message ?? 'Die Änderung konnte nicht gespeichert werden.',
        );
    }
    return response.json();
}

export function savePropertyValue(
    context: Context,
    article: CollectionEntry,
    property: CollectionProperty,
    value: CellValue,
    optionId?: number | null,
    optionIds?: number[],
): Promise<unknown> {
    return jsonRequest(updateCell.url({ ...context, article, property }), {
        value,
        option_id: optionId,
        option_ids: optionIds,
    });
}

export function savePropertyRelations(
    context: Context,
    article: CollectionEntry,
    property: CollectionProperty,
    articleIds: number[],
): Promise<unknown> {
    return jsonRequest(updateCell.url({ ...context, article, property }), { article_ids: articleIds });
}

export function savePropertyLocation(
    context: Context,
    article: CollectionEntry,
    property: CollectionProperty,
    location: LocationValue | null,
): Promise<unknown> {
    return jsonRequest(updateCell.url({ ...context, article, property }), { location });
}

export async function createPropertyOption(
    context: Context,
    property: CollectionProperty,
    label: string,
): Promise<PropertyOption> {
    return (await jsonRequest(storeOption.url({ ...context, property }), { label }, 'POST')) as PropertyOption;
}

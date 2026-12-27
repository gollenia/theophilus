import { router } from '@inertiajs/react';
import i18n from 'i18next';
import { socketHeaders, trackRealtimeWrite } from '@/lib/realtime';
import { update as updateCell } from '@/routes/collections/cells';
import { store as storeOption } from '@/routes/collections/properties/options';
import { catalogIds } from '../../catalogs/catalog';
import type { SaveRows } from './cells/RepeaterEditor';
import type { CollectionEntry, CollectionProperty, LocationValue, PropertyOption, PropertyValue } from './types';

type Context = { revision?: number; workspace: { slug: string }; collection: { id: number } };

import type { RepeaterRow } from './repeater';

type CellValue = RepeaterRow[] | string | number | boolean | null;

export type FieldRemoval = { labels: string[]; count: number; version: string };

export class RequestError extends Error {
    constructor(
        message: string,
        public status: number,
        public removal?: FieldRemoval,
    ) {
        super(message);
    }
}

export function csrfHeaders(): HeadersInit {
    return {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        'X-CSRF-TOKEN': document.querySelector<HTMLMetaElement>('meta[name="csrf-token"]')?.content ?? '',
        ...socketHeaders(),
    };
}

export async function jsonRequest<T = unknown>(url: string, data: unknown, method = 'PUT'): Promise<T> {
    const finish = trackRealtimeWrite();
    try {
        const response = await fetch(url, { method, headers: csrfHeaders(), body: JSON.stringify(data) });
        if (!response.ok) {
            const body = await response.json().catch(() => null);
            throw new RequestError(
                body?.errors?.expression?.[0] ?? body?.message ?? i18n.t('collections:changeFailed'),
                response.status,
                body?.removal,
            );
        }
        return await response.json();
    } finally {
        finish();
    }
}

export function savePropertyValue(
    context: Context,
    article: CollectionEntry,
    property: CollectionProperty,
    value: CellValue,
    optionId?: number | null,
    optionIds?: number[],
): Promise<PropertyValue> {
    return jsonRequest<PropertyValue>(updateCell.url({ ...context, article, property }), {
        revision:
            context.revision ?? article.property_values.find((item) => item.property_id === property.id)?.revision ?? 0,
        catalog_ids:
            property.type === 'catalog'
                ? { value: property.configuration?.catalog_id }
                : property.type === 'repeater'
                  ? Object.fromEntries(
                        (property.configuration?.fields ?? [])
                            .filter((f) => f.type === 'catalog')
                            .map((f) => [f.key, f.catalog_id]),
                    )
                  : undefined,
        value:
            property.type === 'catalog' && property.configuration?.multiple
                ? catalogIds(value as string | null)
                : value,
        option_id: optionId,
        option_ids: optionIds,
    });
}

export function articleRepeaterSave(context: Context): SaveRows {
    return async (entry, schema, rows) => {
        const saved = await savePropertyValue(context, entry, schema, rows);
        router.reload({ only: ['propertyInspector'] });
        return saved;
    };
}

export function savePropertyRelations(
    context: Context,
    article: CollectionEntry,
    property: CollectionProperty,
    articleIds: number[],
): Promise<unknown> {
    return jsonRequest(updateCell.url({ ...context, article, property }), {
        revision:
            context.revision ?? article.property_values.find((item) => item.property_id === property.id)?.revision ?? 0,
        article_ids: articleIds,
    });
}

export function savePropertyLocation(
    context: Context,
    article: CollectionEntry,
    property: CollectionProperty,
    location: LocationValue | null,
): Promise<unknown> {
    return jsonRequest(updateCell.url({ ...context, article, property }), {
        revision:
            context.revision ?? article.property_values.find((item) => item.property_id === property.id)?.revision ?? 0,
        location,
    });
}

export async function createPropertyOption(
    context: Context,
    property: CollectionProperty,
    label: string,
): Promise<PropertyOption> {
    return (await jsonRequest(storeOption.url({ ...context, property }), { label }, 'POST')) as PropertyOption;
}

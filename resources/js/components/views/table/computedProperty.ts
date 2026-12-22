import de from '../../../locales/de/collections.json' with { type: 'json' };
import { getDocumentStatistics } from '../../editor/document-statistics.ts';
import type { CollectionEntry, PropertyType } from './types';

export const computedPropertyTypes: PropertyType[] = ['created_time', 'last_edited_time', 'word_count', 'reading_time'];

export function computedPropertyValue(entry: CollectionEntry, type: PropertyType): string | number | null {
    if (type === 'created_time') return entry.created_at ?? null;
    if (type === 'last_edited_time') {
        const dates = [
            entry.updated_at,
            entry.document?.updated_at,
            ...entry.property_values.map((value) => value.updated_at),
        ].filter((date): date is string => Boolean(date));
        return dates.sort().at(-1) ?? null;
    }
    if (type === 'word_count' || type === 'reading_time') {
        const statistics = entry.document_statistics ?? getDocumentStatistics(entry.document?.content ?? []);
        return type === 'word_count' ? statistics.wordCount : statistics.readingMinutes;
    }
    return null;
}

export function formatComputedProperty(
    entry: CollectionEntry,
    type: PropertyType,
    region?: string,
    readingTime?: (value: number) => string,
): string {
    const value = computedPropertyValue(entry, type);
    if (value === null) return '';
    if (typeof value === 'string') {
        const date = new Date(value);
        return Number.isNaN(date.getTime())
            ? ''
            : new Intl.DateTimeFormat(region, {
                  dateStyle: 'short',
                  timeStyle: 'short',
              }).format(date);
    }
    if (type === 'reading_time')
        return readingTime
            ? readingTime(value)
            : (value === 1 ? de.reading_one : de.reading_other).replace('{{count}}', String(value));
    return new Intl.NumberFormat(region).format(value);
}

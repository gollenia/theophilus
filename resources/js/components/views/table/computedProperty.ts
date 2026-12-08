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

export function formatComputedProperty(entry: CollectionEntry, type: PropertyType): string {
    const value = computedPropertyValue(entry, type);
    if (value === null) return '';
    if (typeof value === 'string') {
        const date = new Date(value);
        return Number.isNaN(date.getTime())
            ? ''
            : new Intl.DateTimeFormat(undefined, {
                  dateStyle: 'short',
                  timeStyle: 'short',
              }).format(date);
    }
    if (type === 'reading_time') return `${value} ${value === 1 ? 'Minute' : 'Minuten'}`;
    return new Intl.NumberFormat(undefined).format(value);
}

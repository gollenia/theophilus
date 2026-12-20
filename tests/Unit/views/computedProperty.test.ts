import assert from 'node:assert/strict';
import { test } from 'node:test';
import { filterCollectionEntries } from '../../../resources/js/components/views/collectionFilters.ts';
import {
    computedPropertyValue,
    formatComputedProperty,
} from '../../../resources/js/components/views/table/computedProperty.ts';
import type { CollectionEntry, CollectionProperty } from '../../../resources/js/components/views/table/types.ts';

const entry: CollectionEntry = {
    id: 1,
    title: 'Artikel',
    created_at: '2026-01-01T10:00:00.000Z',
    updated_at: '2026-01-02T10:00:00.000Z',
    document: {
        updated_at: '2026-01-03T10:00:00.000Z',
        content: [{ type: 'p', children: [{ text: 'Ein ' }, { type: 'a', children: [{ text: 'langer Text' }] }] }],
    },
    outgoing_relations: [],
    property_values: [],
};

test('derives automatic values from document content and the latest change', () => {
    assert.equal(computedPropertyValue(entry, 'created_time'), entry.created_at);
    assert.equal(computedPropertyValue(entry, 'last_edited_time'), entry.document?.updated_at);
    assert.equal(computedPropertyValue(entry, 'word_count'), 3);
    assert.equal(computedPropertyValue(entry, 'reading_time'), 1);
    assert.equal(formatComputedProperty(entry, 'reading_time'), '1 Minute');
    assert.equal(computedPropertyValue({ ...entry, document: null }, 'word_count'), 0);
    assert.equal(
        computedPropertyValue({ ...entry, document_statistics: { wordCount: 201, readingMinutes: 2 } }, 'reading_time'),
        2,
    );
});

test('filters automatic numeric and date values', () => {
    const properties: CollectionProperty[] = [
        { id: 1, name: 'Wörter', type: 'word_count', options: [] },
        { id: 2, name: 'Erstellt', type: 'created_time', options: [] },
    ];
    const filters = {
        combinator: 'and' as const,
        rules: [
            { property_id: 1, operator: 'gte' as const, value: '3' },
            { property_id: 2, operator: 'is' as const, value: '2026-01-01' },
        ],
    };
    assert.deepEqual(filterCollectionEntries([entry], properties, filters), [entry]);
    assert.deepEqual(
        filterCollectionEntries([entry], properties, { ...filters, rules: [{ ...filters.rules[0], value: '4' }] }),
        [],
    );
});

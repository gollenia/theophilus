import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
    type CollectionFilters,
    filterCollectionEntries,
} from '../../../resources/js/components/views/collectionFilters.ts';
import {
    available,
    catalogFields,
    inventory,
    type Matching,
    rankMatches,
} from '../../../resources/js/components/views/matching.ts';
import type { CollectionEntry, CollectionProperty } from '../../../resources/js/components/views/table/types.ts';

const properties: CollectionProperty[] = [
    {
        id: 1,
        name: 'Stock',
        type: 'repeater',
        configuration: {
            fields: [
                { key: 'food', label: 'Food', type: 'catalog', catalog_id: 'ingredients' },
                { key: 'ready', label: 'Ready', type: 'boolean' },
                { key: 'zone', label: 'Zone', type: 'select', options: ['cold', 'dry'] },
            ],
        },
        options: [],
    },
    {
        id: 2,
        name: 'Other',
        type: 'catalog',
        configuration: { catalog_id: 'ingredients', multiple: true },
        options: [],
    },
];
function entry(id: number, items: unknown[], other: string | null = null): CollectionEntry {
    return {
        id,
        title: 'Fridge',
        outgoing_relations: [],
        property_values: [JSON.stringify(items), other].map((value_text, i) => ({
            property_id: i + 1,
            value_text,
            options: [],
            value_number: null,
            value_date: null,
            value_boolean: null,
        })),
    };
}
const fridge = entry(1, [
    { food: 'butter', ready: false },
    { food: 'milk', ready: true, zone: 'cold' },
    { food: 'apple' },
]);
const filters: CollectionFilters = {
    combinator: 'and',
    rules: [
        { property_id: 1, field: 'food', operator: 'is', value: 'butter' },
        { property_id: 1, field: 'ready', operator: 'is', value: 'true' },
    ],
};
const fields = catalogFields(properties).map((f) => f.path);
const config: Matching = { catalog: 'ingredients', fields, stock: [fields[0]], source: 1, filters };

test('AND stays within one row, OR merges qualifying rows and the ordinary view retains the entire entry', () => {
    assert.deepEqual(filterCollectionEntries([fridge], properties, filters), []);
    assert.deepEqual([...inventory([fridge], properties, config)], []);
    assert.deepEqual(
        [...inventory([fridge], properties, { ...config, filters: { ...filters, combinator: 'or' } })],
        ['butter', 'milk'],
    );
    const ready: CollectionFilters = { combinator: 'and', rules: [filters.rules[1]] };
    assert.equal(filterCollectionEntries([fridge], properties, ready)[0], fridge);
    assert.deepEqual([...inventory([fridge], properties, { ...config, filters: ready })], ['milk']);
});
test('false, empty, select and title filters retain their types', () => {
    const check = (field: string, operator: 'empty' | 'is', value: string) => [
        ...inventory([fridge], properties, {
            ...config,
            filters: {
                combinator: 'and',
                rules: [
                    { property_id: 0, operator: 'contains', value: 'rid' },
                    { property_id: 1, field, operator, value },
                ],
            },
        }),
    ];
    assert.deepEqual(check('ready', 'is', 'false'), ['butter']);
    assert.deepEqual(check('ready', 'empty', ''), ['apple']);
    assert.deepEqual(check('zone', 'is', 'cold'), ['milk']);
});
test('rank unique requirements across fields, ignore unrelated stock, preserve ties and apply the exact cutoff', () => {
    const entries = [
        entry(1, [{ food: 'milk' }], '["milk","butter"]'),
        entry(2, [], 'milk'),
        entry(3, []),
        entry(4, [], 'milk'),
        entry(5, [], 'apple'),
    ];
    const stock = new Set(['milk', 'garlic']);
    const results = rankMatches(entries, fields, stock, 50);
    assert.deepEqual(
        results.map((r) => r.entry.id),
        [2, 4, 1],
    );
    assert.deepEqual(results[2].missing, ['butter']);
    assert.equal(results[2].ratio, 0.5);
    assert.equal(rankMatches(entries, fields, stock, 51).length, 2);
    assert.equal(rankMatches(entries, fields, stock, 100).length, 2);
    assert.equal(rankMatches(entries, fields, new Set(), 0).length, 0);
});
test('personal choices survive an inventory refresh without writing to the source', () => {
    const personal = { added: ['apple'], excluded: ['milk'], minimum: 0 };
    const stock = new Set(['milk']);
    assert.deepEqual([...available(stock, personal)], ['apple']);
    assert.deepEqual([...stock], ['milk']);
    assert.deepEqual([...available(new Set(['milk', 'butter']), personal)], ['butter', 'apple']);
});

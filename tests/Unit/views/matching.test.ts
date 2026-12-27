import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
    type CollectionFilters,
    filterCollectionEntries,
} from '../../../resources/js/components/views/collectionFilters.ts';
import {
    automaticMatching,
    available,
    catalogFields,
    inventory,
    type Matching,
    rankMatches,
    readPreferences,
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
test('rank unique requirements across fields, ignore unrelated stock, preserve ties and limit missing items', () => {
    const entries = [
        entry(1, [{ food: 'milk' }], '["milk","butter"]'),
        entry(2, [], 'milk'),
        entry(3, []),
        entry(4, [], 'milk'),
        entry(5, [], 'apple'),
        entry(6, [], '["milk","butter","egg"]'),
        entry(7, [], '["milk","butter","egg","salt"]'),
    ];
    const stock = new Set(['milk', 'garlic']);
    const results = rankMatches(entries, fields, stock, null);
    assert.deepEqual(
        results.map((r) => r.entry.id),
        [2, 4, 1, 6, 7],
    );
    assert.deepEqual(results[2].missing, ['butter']);
    assert.equal(results[2].total, 2);
    assert.equal(rankMatches(entries, fields, stock, 1).length, 3);
    assert.equal(rankMatches(entries, fields, stock, 0).length, 2);
    assert.equal(rankMatches(entries, fields, stock, 2).length, 4);
    assert.equal(rankMatches(entries, fields, new Set(), 0).length, 0);
});
test('personal choices survive an inventory refresh without writing to the source', () => {
    const personal = { added: ['apple'], excluded: ['milk'], maxMissing: null };
    const stock = new Set(['milk']);
    assert.deepEqual([...available(stock, personal)], ['apple']);
    assert.deepEqual([...stock], ['milk']);
    assert.deepEqual([...available(new Set(['milk', 'butter']), personal)], ['butter', 'apple']);
});

test('legacy percentages never hide recipes and personal items are preserved', () => {
    const items = { added: ['garlic'], excluded: ['ice'] };
    assert.deepEqual(readPreferences({ ...items, minimum: 100 }), { ...items, maxMissing: null });
    for (const maxMissing of [null, 0, 1, 2])
        assert.deepEqual(readPreferences({ ...items, maxMissing }), { ...items, maxMissing });
    assert.equal(readPreferences({ ...items, maxMissing: 90 }).maxMissing, null);
});

test('one catalog field works immediately without a source or filters, even inside a repeater', () => {
    for (const property of properties) {
        const auto = automaticMatching(catalogFields([property]));
        assert.ok(auto);
        assert.equal(auto.catalog, 'ingredients');
        assert.equal(auto.source, null);
        assert.deepEqual(auto.stock, []);
        assert.deepEqual(auto.filters.rules, []);
        assert.equal(
            rankMatches([entry(1, [{ food: 'garlic' }], 'garlic')], auto.fields, new Set(['garlic']), null).length,
            1,
        );
    }
});
test('ambiguous and absent catalog fields never silently select the first property', () => {
    assert.equal(automaticMatching(catalogFields(properties)), undefined);
    assert.equal(automaticMatching(catalogFields([])), undefined);
});

test('custom tool catalogs work with the same selection and missing-item limits', () => {
    const tools: CollectionProperty = {
        id: 2,
        name: 'Tools',
        type: 'catalog',
        options: [],
        configuration: { catalog_id: 'workshop-tools', multiple: true },
    };
    const auto = automaticMatching(catalogFields([tools]));
    assert.ok(auto);
    assert.equal(auto.catalog, 'workshop-tools');
    const projects = [entry(1, [], '["hammer","saw","drill"]'), entry(2, [], '["hammer","saw"]')];
    const availableTools = new Set(['hammer', 'saw']);
    const results = rankMatches(projects, auto.fields, availableTools, 1);
    assert.deepEqual(
        results.map((r) => r.missing),
        [[], ['drill']],
    );
    assert.deepEqual(
        rankMatches(projects, auto.fields, availableTools, 0).map((r) => r.entry.id),
        [2],
    );
});

import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
    filterCollectionEntries,
    readCollectionFilters,
    writeCollectionFilters,
} from '../../../resources/js/components/views/collectionFilters.ts';
import { filterEntriesByTitle } from '../../../resources/js/components/views/filterCollectionTitles.ts';
import type {
    CollectionEntry,
    CollectionProperty,
    PropertyValue,
} from '../../../resources/js/components/views/table/types.ts';

const properties: CollectionProperty[] = [
    { id: 1, name: 'Beschreibung', type: 'text', options: [] },
    { id: 2, name: 'Wert', type: 'number', options: [] },
    { id: 3, name: 'Datum', type: 'date', options: [] },
    { id: 4, name: 'Aktiv', type: 'boolean', options: [] },
    { id: 5, name: 'Tags', type: 'multi_select', options: [] },
    { id: 6, name: 'Person', type: 'person', options: [] },
    { id: 7, name: 'Formel', type: 'formula', options: [] },
    { id: 8, name: 'Bibel', type: 'bible_reference', options: [] },
    { id: 9, name: 'Historisch', type: 'historical_date', options: [] },
    { id: 10, name: 'Verknüpfung', type: 'relation', options: [] },
];
const value = (property_id: number, patch: Partial<PropertyValue>): PropertyValue => ({
    property_id,
    value_text: null,
    value_number: null,
    value_boolean: null,
    value_date: null,
    options: [],
    ...patch,
});
const first: CollectionEntry = {
    id: 1,
    title: 'Bergtour',
    outgoing_relations: [{ property_id: 10, target_article_id: 99, target_article: { id: 99, title: 'Wien' } }],
    formula_results: { 7: { value: 12, error: null } },
    property_values: [
        value(1, { value_text: 'Schöne Aussicht' }),
        value(2, { value_number: '0' }),
        value(3, { value_date: '2026-03-04' }),
        value(4, { value_boolean: false }),
        value(5, {
            options: [
                { id: 21, label: 'Rot', position: 0 },
                { id: 22, label: 'Blau', position: 1 },
            ],
        }),
        value(6, { value_user_id: 3 }),
        value(8, { value_text: '{"label":"Johannes 3,16"}' }),
        value(9, { value_text: '{"year":500,"era":"bce","approximate":false}' }),
    ],
};
const second: CollectionEntry = { id: 2, title: 'Spaziergang', outgoing_relations: [], property_values: [] };
const entries = [first, second];

test('searches titles case-insensitively and combines with property filters', () => {
    const filtered = filterCollectionEntries(entries, properties, {
        combinator: 'and',
        rules: [{ property_id: 1, operator: 'contains', value: 'Aussicht' }],
    });

    assert.deepEqual(filterEntriesByTitle(filtered, '  BERG '), [first]);
    assert.deepEqual(filterEntriesByTitle(filtered, 'Spaziergang'), []);
    assert.deepEqual(filterEntriesByTitle(entries, '  '), entries);
    assert.deepEqual(
        filterEntriesByTitle([{ ...second, title: '' }], 'unbenannt').map((entry) => entry.id),
        [2],
    );
});
const rule = (
    property_id: number,
    operator: import('../../../resources/js/components/views/collectionFilters.ts').FilterOperator,
    expected = '',
) => ({ property_id, operator, value: expected });

test('matches title, text, numbers, dates and boolean values with all or any conditions', () => {
    assert.deepEqual(
        filterCollectionEntries(entries, properties, {
            combinator: 'and',
            rules: [
                rule(0, 'contains', 'BERG'),
                rule(2, 'is', '0'),
                rule(3, 'gt', '2026-01-01'),
                rule(4, 'is', 'false'),
            ],
        }).map((entry) => entry.id),
        [1],
    );
    assert.deepEqual(
        filterCollectionEntries(entries, properties, {
            combinator: 'or',
            rules: [rule(0, 'is', 'Bergtour'), rule(0, 'is', 'Spaziergang')],
        }).map((entry) => entry.id),
        [1, 2],
    );
    assert.deepEqual(
        filterCollectionEntries(entries, properties, { combinator: 'and', rules: [rule(2, 'is_not', '1')] }).map(
            (entry) => entry.id,
        ),
        [1],
    );
});

test('matches options, people, formulas, relations and formatted special properties', () => {
    const rules = [
        rule(5, 'is', '22'),
        rule(5, 'is_not', '30'),
        rule(6, 'is', '3'),
        rule(7, 'gte', '12'),
        rule(8, 'contains', 'Johannes'),
        rule(9, 'contains', 'v. Chr.'),
        rule(9, 'contains', 'BC'),
        rule(10, 'contains', 'Wien'),
    ];
    assert.deepEqual(
        filterCollectionEntries(entries, properties, { combinator: 'and', rules }).map((entry) => entry.id),
        [1],
    );
    assert.equal(
        filterCollectionEntries(entries, properties, { combinator: 'and', rules: [rule(5, 'is_not', '21')] }).length,
        0,
    );
});

test('handles empty values and obsolete properties without hiding every entry', () => {
    assert.deepEqual(
        filterCollectionEntries(entries, properties, { combinator: 'and', rules: [rule(4, 'not_empty')] }).map(
            (entry) => entry.id,
        ),
        [1],
    );
    assert.deepEqual(
        filterCollectionEntries(entries, properties, { combinator: 'and', rules: [rule(2, 'empty')] }).map(
            (entry) => entry.id,
        ),
        [2],
    );
    assert.deepEqual(
        filterCollectionEntries(entries, properties, { combinator: 'or', rules: [rule(999, 'is', 'x')] }),
        entries,
    );
});

test('formula filters handle text and false values without treating them as empty', () => {
    const textEntry = { ...first, formula_results: { 7: { value: 'Fertig', error: null } } };
    const booleanEntry = { ...first, formula_results: { 7: { value: false, error: null } } };
    assert.equal(
        filterCollectionEntries([textEntry], properties, { combinator: 'and', rules: [rule(7, 'contains', 'fert')] })
            .length,
        1,
    );
    assert.equal(
        filterCollectionEntries([booleanEntry], properties, { combinator: 'and', rules: [rule(7, 'is', 'false')] })
            .length,
        1,
    );
    assert.equal(
        filterCollectionEntries([booleanEntry], properties, { combinator: 'and', rules: [rule(7, 'empty')] }).length,
        0,
    );
});

test('filter settings persist separately per view and tolerate invalid or unavailable browser storage', () => {
    const data = new Map<string, string>();
    const storage = {
        getItem: (key: string) => data.get(key) ?? null,
        setItem: (key: string, value: string) => {
            data.set(key, value);
        },
    };
    const table = { combinator: 'and' as const, rules: [rule(0, 'contains', 'Berg')] };
    const cards = { combinator: 'or' as const, rules: [rule(4, 'is', 'false')] };
    writeCollectionFilters(storage, 'workspace:collection:table', table);
    writeCollectionFilters(storage, 'workspace:collection:cards', cards);
    assert.deepEqual(readCollectionFilters(storage, 'workspace:collection:table'), table);
    assert.deepEqual(readCollectionFilters(storage, 'workspace:collection:cards'), cards);
    data.set('broken', '{');
    assert.deepEqual(readCollectionFilters(storage, 'broken'), { combinator: 'and', rules: [] });
    assert.deepEqual(
        readCollectionFilters(
            {
                getItem: () => {
                    throw new Error('unavailable');
                },
            },
            'table',
        ),
        { combinator: 'and', rules: [] },
    );
});

test('catalog filtering matches each linked place independently including legacy single IDs', () => {
    const places: CollectionProperty = {
        id: 11,
        type: 'catalog',
        name: 'Places',
        options: [],
        configuration: { multiple: true },
        catalog: {
            code: 'places',
            provided: false,
            name: 'Places',
            fields: [],
            items: {
                a: { code: 'a', name: 'Jerusalem', deleted: false, values: {} },
                b: { code: 'b', name: 'Nazareth', deleted: false, values: {} },
            },
        },
    };
    const sermon = { ...first, property_values: [value(11, { value_text: '["a","b"]' })] };
    const legacy = { ...second, property_values: [value(11, { value_text: 'a' })] };
    const find = (name: string) =>
        filterCollectionEntries([sermon, legacy], [places], {
            combinator: 'and',
            rules: [{ property_id: 11, operator: 'is', value: name }],
        });
    assert.deepEqual(find('Jerusalem'), [sermon, legacy]);
    assert.deepEqual(find('Nazareth'), [sermon]);
});

test('filters by stable IDs for relations, multi-select and article tags', () => {
    const fields: CollectionProperty[] = [...properties, { id: 11, name: 'Tags', type: 'tags', options: [] }];
    const tags = {
        1: [
            { kind: 'article', tag_id: 3, orphan: false },
            { kind: 'block', tag_id: 4, orphan: false },
        ],
        2: [],
    };
    const find = (...rules: ReturnType<typeof rule>[]) =>
        filterCollectionEntries(entries, fields, { combinator: 'and', rules }, tags);
    assert.deepEqual(find(rule(10, 'any_of', '99'), rule(5, 'all_of', '["21","22"]'), rule(11, 'any_of', '3')), [
        first,
    ]);
    assert.deepEqual(find(rule(11, 'any_of', '4')), []);
    assert.deepEqual(find(rule(11, 'empty')), [second]);
    assert.deepEqual(find(rule(5, 'none_of', '["22","23"]')), []);
    assert.deepEqual(find(rule(5, 'none_of', '23')), [first]);
});
test('catalog choices compare exact codes, preserve legacy name filters and constrain the same repeater row', () => {
    const countries: CollectionProperty = {
        id: 11,
        name: 'Country',
        type: 'catalog',
        options: [],
        configuration: { multiple: true },
        catalog: {
            code: 'country',
            name: 'Countries',
            provided: true,
            fields: [],
            items: { AT: { code: 'AT', name: 'Austria', deleted: false, values: {} } },
        },
    };
    const rows: CollectionProperty = {
        id: 12,
        name: 'Stops',
        type: 'repeater',
        options: [],
        configuration: {
            fields: [
                { type: 'catalog', key: 'country', label: 'Country', catalog: countries.catalog },
                { type: 'number', key: 'days', label: 'Days' },
            ],
        },
    };
    const trip = {
        ...first,
        property_values: [
            value(11, { value_text: '["AT","IT"]' }),
            value(12, { value_text: '[{"country":"AT","days":1},{"country":"IT","days":3}]' }),
        ],
    };
    const find = (...rules: (ReturnType<typeof rule> & { field?: string })[]) =>
        filterCollectionEntries([trip], [countries, rows], { combinator: 'and', rules });
    assert.deepEqual(find(rule(11, 'all_of', '["IT","AT"]'), rule(11, 'contains', 'Austria')), [trip]);
    assert.deepEqual(find(rule(11, 'all_of', '["AT","DE"]')), []);
    assert.deepEqual(find(rule(11, 'any_of', 'at')), []);
    const days = { ...rule(12, 'gt', '2'), field: 'days' };
    assert.deepEqual(find({ ...rule(12, 'any_of', 'AT'), field: 'country' }, days), []);
    assert.deepEqual(find({ ...rule(12, 'any_of', '["AT","IT"]'), field: 'country' }, days), [trip]);
});

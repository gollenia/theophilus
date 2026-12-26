import assert from 'node:assert/strict';
import test from 'node:test';
import {
    bindCatalogs,
    catalogDisplayValue,
    duplicateEntry,
    inputs,
} from '../../../resources/js/components/catalogs/catalog.ts';
import {
    catalogFilterValue,
    catalogProperties,
    filterCatalog,
    toggleCatalogFilter,
} from '../../../resources/js/components/catalogs/catalogFilters.ts';
import { previewResults } from '../../../resources/js/components/views/table/formulaPreview.ts';
import { formulaReferences } from '../../../resources/js/components/views/table/formulaReferences.ts';
import { fieldValue, normalizeRow } from '../../../resources/js/components/views/table/repeater.ts';

test('catalog previews resolve direct values and numeric repeater fields without copying data into rows', () => {
    const fields = [
        { key: 'food', label: 'Food', type: 'catalog' as const, catalog_id: 'foods' },
        { key: 'g', label: 'Grams', type: 'number' as const },
    ];
    const expr = ['/', ['*', '_cat_4_food_kcal', 'g'], 100] as const;
    const properties = bindCatalogs(
        [
            { id: 1, type: 'catalog', name: 'Food', options: [], configuration: { catalog_id: 'foods' } },
            {
                id: 2,
                type: 'repeater',
                name: 'Rows',
                options: [],
                configuration: {
                    fields: [...fields, { type: 'formula', key: 'energy', label: 'Energy', instructions: expr }],
                },
            },
            {
                id: 3,
                type: 'formula',
                name: 'Total',
                options: [],
                formula: {
                    expression: '',
                    preview: {
                        inputs: [2],
                        instructions: {
                            aggregate: 'row_sum',
                            property_id: 2,
                            expression: 'energy',
                            computed: { energy: expr },
                        },
                    },
                },
            },
            {
                id: 4,
                type: 'formula',
                name: 'Calories',
                options: [],
                formula: { expression: '', preview: { inputs: [1], instructions: ['catalog', 1, 'kcal'] } },
            },
        ],
        {
            foods: {
                code: 'foods',
                name: 'Foods',
                provided: false,
                fields: [{ type: 'number', key: 'kcal', label: 'Calories' }],
                items: { apple: { name: 'Apple', code: 'apple', deleted: true, values: { kcal: 52 } } },
            },
        },
    );
    const configured = properties[1].configuration.fields;
    const row = { food: 'apple', g: 150 };
    const entry = { id: 1, title: 'Example', property_values: [], outgoing_relations: [] };
    assert.equal(inputs(configured)[0].key, '_cat_4_food_kcal');
    assert.equal(fieldValue(configured[2], row), 78);
    assert.deepEqual(normalizeRow(configured, row), { food: 'apple', g: 150 });
    assert.equal(previewResults(entry, properties, { property_id: 2, rows: [row] })[3].value, 78);
    assert.equal(previewResults(entry, properties, { property_id: 1, value_text: 'apple' })[4].value, 52);
    assert.equal(formulaReferences('catalog(1, "kcal")', { properties })[0].label, 'Food › Calories');
});

test('catalog management filters typed fields and keeps active and inactive entries separate', () => {
    const fields = [
        { key: 'kcal', label: 'Energy', type: 'number' as const },
        { key: 'category', label: 'Category', type: 'select' as const, options: ['Fruit', 'Vegetable'] },
        { key: 'organic', label: 'Organic', type: 'boolean' as const },
    ];
    const apple = {
        code: 'apple',
        name: 'Apple',
        names: {},
        deleted: false,
        values: { kcal: 52, category: 'Fruit', organic: false },
    };
    const items = [
        apple,
        { ...apple, code: 'pear', disabled: true },
        { ...apple, code: 'old', disabled: true, deleted: true },
    ];
    const filters = {
        combinator: 'and' as const,
        rules: [
            { property_id: 1, operator: 'lt' as const, value: '100' },
            { property_id: 2, operator: 'is' as const, value: '1' },
            { property_id: 3, operator: 'is' as const, value: 'false' },
        ],
    };
    assert.deepEqual(filterCatalog(items, fields, filters, false), [apple]);
    assert.deepEqual(filterCatalog(items, fields, filters, true), [items[1]]);
    filters.rules[0].value = '50';
    assert.deepEqual(filterCatalog(items, fields, filters, true), []);
});

test('duplicates editable catalog data without reusing the original identity or status', () => {
    const source = {
        code: 'apple',
        version: 'original',
        name: 'Apfel',
        names: {},
        local: { de: 'Apfel', en: 'Apple' },
        icon: 'lucide:apple',
        values: { energy: 52, organic: false },
        disabled: true,
        deleted: false,
    };
    const draft = duplicateEntry(source, 'de', 'Apfel (Kopie)');
    assert.deepEqual(draft, {
        names: { de: 'Apfel (Kopie)', en: 'Apple' },
        icon: 'lucide:apple',
        values: { energy: 52, organic: false },
    });
    draft.values.energy = 60;
    assert.equal(source.values.energy, 52);
    assert.equal(source.local.de, 'Apfel');
});

test('catalog cell clicks toggle exact rules and keep existing conditions', () => {
    const fields = [{ key: 'family', label: 'Family', type: 'text' as const }];
    const apple = {
        code: 'apple',
        name: 'Apple',
        names: {},
        deleted: false,
        values: { family: 'Fruit', count: 0, flag: false },
    };
    const items = [apple, { ...apple, code: 'other', values: { ...apple.values, family: 'Dried fruit' } }];
    const initial = {
        combinator: 'and' as const,
        rules: [{ property_id: 0, operator: 'contains' as const, value: 'app' }],
    };
    const clicked = toggleCatalogFilter(initial, 1, 'Fruit');
    assert.deepEqual(filterCatalog(items, fields, clicked, false), [apple]);
    assert.deepEqual(toggleCatalogFilter(clicked, 1, 'Fruit'), initial);
    assert.equal(
        catalogFilterValue(apple, { key: 'family', label: 'Family', type: 'select', options: ['Other', 'Fruit'] }),
        '2',
    );
    assert.equal(catalogFilterValue(apple, { key: 'flag', label: 'Flag', type: 'boolean' }), 'false');
    assert.equal(catalogFilterValue(apple, { key: 'count', label: 'Count', type: 'number' }), 0);
    assert.equal(catalogFilterValue(apple, { key: 'parent', label: 'Parent', type: 'text' }), null);
});

test('catalog references display the current name and filter by ID even for identical labels', () => {
    const field = { key: 'family', label: 'Family', type: 'text' as const, reference: 'self' as const };
    const cheese = {
        code: 'cheeses',
        name: 'Käse',
        names: { en: 'Cheeses' },
        deleted: false,
        disabled: true,
        values: {},
    };
    const other = { ...cheese, code: 'other' };
    const gouda = { code: 'gouda', name: 'Gouda', names: {}, deleted: false, values: { family: 'cheeses' } };
    const second = { ...gouda, code: 'second', values: { family: 'other' } };
    const items = [cheese, other, gouda, second];
    const choices = catalogProperties([field], items)[0].catalog?.items;
    assert.equal(catalogDisplayValue(field, 'cheeses', choices), 'Käse');
    assert.equal(catalogDisplayValue({ ...field, reference: undefined }, 'cheeses', choices), 'cheeses');
    assert.equal(catalogDisplayValue(field, 'unknown', choices), 'unknown');
    assert.deepEqual(Object.keys(choices ?? {}), ['cheeses', 'other']);
    const exact = toggleCatalogFilter({ combinator: 'and', rules: [] }, 1, 'cheeses');
    assert.deepEqual(filterCatalog(items, [field], exact, false), [gouda]);
    const partial = {
        combinator: 'and' as const,
        rules: [{ property_id: 1, operator: 'contains' as const, value: 'käs' }],
    };
    assert.deepEqual(filterCatalog(items, [field], partial, false), [gouda, second]);
    cheese.name = 'Hartkäse';
    assert.equal(catalogProperties([field], items)[0].catalog?.items?.cheeses.name, 'Hartkäse');
    assert.deepEqual(filterCatalog(items, [field], exact, false), [gouda]);
    assert.equal(cheese.disabled, true);
});

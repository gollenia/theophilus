import assert from 'node:assert/strict';
import test from 'node:test';
import { bindCatalogs, inputs } from '../../../resources/js/components/catalogs/catalog.ts';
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

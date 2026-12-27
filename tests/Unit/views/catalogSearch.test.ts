import assert from 'node:assert/strict';
import { test } from 'node:test';
import { searchCatalogItems } from '../../../resources/js/components/catalogs/catalogSearch.ts';

const items = [
    { code: 'wine', name: 'Apfelschaumwein' },
    { code: 'egg', name: 'Hühnerei', search: ['Hühnerei', 'Ei', 'Eier'], otherNames: ['egg'] },
    { code: 'boiled', name: 'Hartgekochtes Ei' },
    { code: 'foreign', name: 'A', otherNames: ['Ei'] },
    { code: 'white', name: 'Eiweiß' },
    { code: 'pear', name: 'Birne' },
].map((item) => ({ ...item, deleted: false, values: {} }));

test('exact local synonyms outrank word starts, substrings and foreign matches', () => {
    const results = searchCatalogItems(items, ' eI ', 'de');
    assert.deepEqual(
        results.map((item) => item.code),
        ['egg', 'white', 'boiled', 'wine', 'foreign'],
    );
    assert.equal(searchCatalogItems(items, 'Eier', 'de')[0].code, 'egg');
});

test('empty queries sort by display name and codes remain searchable', () => {
    assert.equal(searchCatalogItems(items, '', 'de')[0].code, 'foreign');
    assert.equal(searchCatalogItems(items, 'pear', 'de')[0].name, 'Birne');
    assert.equal(items[0].code, 'wine');
});

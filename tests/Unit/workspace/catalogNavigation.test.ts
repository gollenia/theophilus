import assert from 'node:assert/strict';
import test from 'node:test';
import { searchCatalogs } from '../../../resources/js/components/workspace/catalogNavigation.ts';

test('global catalog matches respect workspace and article-specific filters', () => {
    const filters = {
        workspace: 'all',
        titleOnly: false,
        parent: null,
        dateFrom: '',
        dateTo: '',
        dateField: 'edited' as const,
    };
    const links = [
        { workspace_id: 1, slug: 'one', workspace: 'One', code: 'ingredients', name: 'Zutaten' },
        { workspace_id: 2, slug: 'two', workspace: 'Two', code: 'ingredients', name: 'Zutaten' },
    ];
    assert.deepEqual(searchCatalogs(links, ' ZUT ', filters), links);
    assert.deepEqual(searchCatalogs(links, 'zut', { ...filters, workspace: '2' }), [links[1]]);
    assert.deepEqual(searchCatalogs(links, 'zut', { ...filters, dateFrom: '2026-01-01' }), []);
    assert.deepEqual(searchCatalogs(links, 'zut', { ...filters, parent: { id: 4, title: 'Test' } }), []);
    assert.deepEqual(searchCatalogs(links, 'other', filters), []);
});

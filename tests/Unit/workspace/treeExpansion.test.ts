import { test } from 'node:test';
import assert from 'node:assert/strict';
import { expandNavigationPath, readExpandedTree } from '../../../resources/js/components/tree/treeExpansion.ts';
import type { ArticleTreeItem } from '../../../resources/js/components/workspace/types.ts';

const leaf: ArticleTreeItem = { id: 3, resource_id: 7, type: 'collection', title: 'Collection', children: [] };
const folder: ArticleTreeItem = { id: 2, resource_id: 6, type: 'article', title: 'Seite', children: [leaf] };
const root: ArticleTreeItem = { id: 1, resource_id: 5, type: 'article', title: 'Ordner', children: [folder] };

test('restores saved branches and opens the path to the selected item', () => {
    const storage = { getItem: () => '["8", "1", "8", 2, "invalid"]' };
    const expanded = readExpandedTree(storage, 'workspace');
    assert.deepEqual(expanded, ['8', '1']);
    assert.deepEqual(expandNavigationPath(expanded, [root, folder, leaf]), ['8', '1', '2']);
    assert.deepEqual(expanded, ['8', '1']);
});

test('expands the selected page if it has children and handles inaccessible or corrupt storage', () => {
    assert.deepEqual(expandNavigationPath([], [root, folder]), ['1', '2']);
    assert.deepEqual(readExpandedTree({ getItem: () => '{' }, 'workspace'), []);
    assert.deepEqual(readExpandedTree({ getItem: () => { throw new Error('unavailable'); } }, 'workspace'), []);
});

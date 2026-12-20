import assert from 'node:assert/strict';
import { test } from 'node:test';
import { articleNavigationProps, findChildCreationTarget, findSiblingCreationTarget } from '../../../resources/js/components/workspace/navigationPath.ts';
import type { ArticleTreeItem } from '../../../resources/js/components/workspace/types.ts';

const child: ArticleTreeItem = { id: 2, resource_id: 20, type: 'article', title: 'Kind', children: [] };
const parent: ArticleTreeItem = { id: 1, resource_id: 10, type: 'article', title: 'Elternseite', children: [child] };
const collection: ArticleTreeItem = { id: 3, resource_id: 30, type: 'collection', title: 'Collection', children: [] };
const tree = [parent, collection];

test('creates a child of the current document and does not fall back for an unknown document', () => {
    assert.deepEqual(findChildCreationTarget(tree, 20), { type: 'article', parent: child });
    assert.deepEqual(findChildCreationTarget(tree, 10), { type: 'article', parent });
    assert.equal(findChildCreationTarget(tree, 999, 30), null);
    assert.deepEqual(findChildCreationTarget(tree), { type: 'article' });
    assert.deepEqual(findChildCreationTarget(tree, undefined, 30), { type: 'collection', id: 30 });
});

test('chooses the same parent and never falls back to root for an unknown document', () => {
    assert.deepEqual(findSiblingCreationTarget(tree, 20), { type: 'article', parent });
    assert.deepEqual(findSiblingCreationTarget(tree, 10), { type: 'article', parent: undefined });
    assert.deepEqual(findSiblingCreationTarget(tree), { type: 'article' });
    assert.equal(findSiblingCreationTarget(tree, 999), null);
});

test('creates collection entries in the current collection', () => {
    assert.deepEqual(findSiblingCreationTarget(tree, 99, 30), { type: 'collection', id: 30 });
    assert.equal(findSiblingCreationTarget(tree, 99, 999), null);
});

test('only reuses the navigation tree for article visits in the same workspace', () => {
    assert.ok(articleNavigationProps('articles/show', 1, 1)?.includes('document'));
    assert.ok(articleNavigationProps('articles/show', 1, 1)?.includes('childArticles'));
    assert.equal(articleNavigationProps('articles/show', 1, 1)?.includes('articles'), false);
    assert.equal(articleNavigationProps('articles/show', 1, 2), undefined);
    assert.equal(articleNavigationProps('collections/show', 1, 1), undefined);
    assert.equal(articleNavigationProps('articles/show', undefined, undefined), undefined);
});

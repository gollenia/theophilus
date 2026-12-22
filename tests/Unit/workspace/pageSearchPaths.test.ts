import assert from 'node:assert/strict';
import { test } from 'node:test';
import { pageSearchPaths } from '../../../resources/js/components/workspace/pageSearchPaths.ts';
import type { ArticleTreeItem } from '../../../resources/js/components/workspace/types.ts';

test('describes the parent path for nested documents and collection entries', () => {
    const tree: ArticleTreeItem[] = [
        {
            id: 1,
            resource_id: 10,
            type: 'article',
            title: 'Projekt',
            children: [
                { id: 2, resource_id: 20, type: 'article', title: 'Notiz', children: [] },
                {
                    id: 3,
                    resource_id: 30,
                    type: 'collection',
                    title: 'Aufgaben',
                    children: [{ id: 4, resource_id: 40, type: 'article', title: 'Notiz', children: [] }],
                },
            ],
        },
    ];

    const paths = pageSearchPaths(tree, 'Unbenannt');

    assert.equal(paths.get(10), undefined);
    assert.equal(paths.get(20), 'Projekt');
    assert.equal(paths.get(40), 'Projekt / Aufgaben');
    assert.equal(paths.has(30), false);
});

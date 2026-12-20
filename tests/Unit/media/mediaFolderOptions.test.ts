import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mediaFolderOptions } from '../../../resources/js/components/media/mediaFolderOptions.ts';

const folders = [
    { id: 2, name: 'Sondertage', parent_id: 1 },
    { id: 3, name: 'Bilder', parent_id: 2 },
    { id: 1, name: 'Gemeinde', parent_id: null },
    { id: 4, name: 'Bilder', parent_id: null },
];

test('orders nested folders and keeps their full paths', () => {
    assert.deepEqual(mediaFolderOptions(folders, '').map(({ id, depth, path }) => ({ id, depth, path })), [
        { id: 1, depth: 0, path: 'Gemeinde' },
        { id: 2, depth: 1, path: 'Gemeinde / Sondertage' },
        { id: 3, depth: 2, path: 'Gemeinde / Sondertage / Bilder' },
        { id: 4, depth: 0, path: 'Bilder' },
    ]);
});

test('finds folders by name or parent path without mixing identical names', () => {
    assert.deepEqual(mediaFolderOptions(folders, 'SONDERTAGE / bil').map((folder) => folder.id), [3]);
    assert.deepEqual(mediaFolderOptions(folders, 'bilder').map((folder) => folder.id), [3, 4]);
    assert.deepEqual(mediaFolderOptions(folders, 'fehlt'), []);
});

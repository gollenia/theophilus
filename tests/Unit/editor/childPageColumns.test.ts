import assert from 'node:assert/strict';
import test from 'node:test';
import { childPageColumns } from '../../../resources/js/components/editor/child-page-columns.ts';

test('automatic subpage grids balance two and four cards without changing larger grids', () => {
    assert.deepEqual([1, 2, 3, 4, 5, 6].map((n) => childPageColumns(undefined, n)), [1, 2, 3, 2, 3, 3]);
});

test('each block can override the automatic columns and return to automatic layout', () => {
    for (const n of [1, 2, 3, 4]) assert.equal(childPageColumns(n, 4), n);
    for (const value of [null, 0, 5, 2.5, '4']) assert.equal(childPageColumns(value, 4), 2);
});

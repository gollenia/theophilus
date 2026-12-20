import { test } from 'node:test';
import assert from 'node:assert/strict';
import { moveBoardItem } from '../../../resources/js/components/views/board/moveBoardItem.ts';

test('moves a card to an empty column without mutating the original', () => {
    const original = { a: [1, 2], b: [] as number[] };
    assert.deepEqual(moveBoardItem(original, 'a', 'b', 0, 0), { a: [2], b: [1] });
    assert.deepEqual(original, { a: [1, 2], b: [] });
});

test('reorders cards and rejects invalid drop positions', () => {
    const original = { a: [1, 2, 3], b: [4] };
    assert.deepEqual(moveBoardItem(original, 'a', 'a', 0, 2), { a: [2, 3, 1], b: [4] });
    assert.deepEqual(moveBoardItem(original, 'a', 'b', 1, 99), { a: [1, 3], b: [4, 2] });
    assert.equal(moveBoardItem(original, 'a', 'missing', 0, 0), null);
    assert.equal(moveBoardItem(original, 'a', 'b', 5, 0), null);
});

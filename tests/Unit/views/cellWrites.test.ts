import assert from 'node:assert/strict';
import test from 'node:test';
import { createCellWrites } from '../../../resources/js/components/views/table/cellWrites.ts';

test('rapid saves use the confirmed revision without blocking other cells', async () => {
    const writes = createCellWrites();
    const first = Promise.withResolvers<string>();
    const revisions: number[] = [];
    const save = writes.save('1:1', 5, revision => {
        revisions.push(revision);
        return first.promise;
    });
    const second = writes.save('1:1', 5, async revision => revisions.push(revision));
    assert.equal(await writes.save('1:2', 0, async revision => revision), 0);
    assert.deepEqual(revisions, [5]);
    first.resolve('OK');
    assert.equal(await save, 'OK');
    await second;
    assert.deepEqual(revisions, [5, 6]);
    assert.equal(await writes.save('1:1', 5, async revision => revision), 7);
    writes.refreshed();
    assert.equal(await writes.save('1:1', 11, async revision => revision), 11);
});

test('a rejected write never advances a revision or retries over a conflict', async () => {
    const writes = createCellWrites();
    const first = Promise.withResolvers<void>();
    const save = writes.save('1:1', 3, () => first.promise);
    const next = writes.save('1:1', 3, async () => assert.fail('must not overwrite'));
    first.reject(new Error('conflict'));
    await Promise.all([assert.rejects(save, /conflict/), assert.rejects(next, /conflict/)]);
    assert.equal(await writes.save('1:1', 3, async revision => revision), 3);
});

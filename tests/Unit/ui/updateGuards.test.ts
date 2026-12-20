import assert from 'node:assert/strict';
import { test } from 'node:test';
import { canApplyUpdate, registerUpdateGuard } from '../../../resources/js/lib/update-guards.ts';

test('updates wait for all guards and stop if a save fails', async () => {
    const removeSave = registerUpdateGuard(async () => true);
    const removeRecording = registerUpdateGuard(() => false);
    assert.equal(await canApplyUpdate(), false);
    removeRecording();
    assert.equal(await canApplyUpdate(), true);
    removeSave();
});

test('a failed guard prevents an update', async () => {
    const remove = registerUpdateGuard(() => { throw new Error('failed'); });
    assert.equal(await canApplyUpdate(), false);
    remove();
});

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { canApplyUpdate, prepareUpdate, registerUpdateGuard } from '../../../resources/js/lib/update-guards.ts';

test('updates wait for all guards and stop if a save fails', async () => {
    const removeSave = registerUpdateGuard(async () => true);
    const removeRecording = registerUpdateGuard(() => false);
    assert.equal(await canApplyUpdate(), false);
    removeRecording();
    assert.equal(await canApplyUpdate(), true);
    removeSave();
});

test('a failed guard prevents an update', async () => {
    const remove = registerUpdateGuard(() => {
        throw new Error('failed');
    });
    assert.equal(await canApplyUpdate(), false);
    remove();
});

test('updates require a connection and saved work before activation and before reload', async () => {
    let permitted = false;
    let calls = 0;
    const remove = registerUpdateGuard(() => permitted);
    const activate = async () => {
        calls++;
        return true;
    };
    try {
        assert.equal(await prepareUpdate(activate, () => false), 'offline');
        assert.equal(await prepareUpdate(activate, () => true), 'blocked');
        assert.equal(calls, 0);
        permitted = true;
        assert.equal(
            await prepareUpdate(
                async () => false,
                () => true,
            ),
            'failed',
        );
        assert.equal(
            await prepareUpdate(
                async () => {
                    permitted = false;
                    return true;
                },
                () => true,
            ),
            'blocked',
        );
        permitted = true;
        assert.equal(await prepareUpdate(activate, () => true), 'ready');
        assert.equal(calls, 1);
    } finally {
        remove();
    }
});

test('a stalled editor save returns control without activating the update', async (context) => {
    context.mock.timers.enable({ apis: ['setTimeout'] });
    const remove = registerUpdateGuard(() => new Promise<boolean>(() => {}));
    try {
        const result = prepareUpdate(
            async () => assert.fail('unexpected activation'),
            () => true,
        );
        context.mock.timers.tick(15000);
        assert.equal(await result, 'blocked');
    } finally {
        remove();
    }
});

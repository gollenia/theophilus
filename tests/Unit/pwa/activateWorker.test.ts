import assert from 'node:assert/strict';
import { test } from 'node:test';
import { setImmediate } from 'node:timers/promises';
import { activatePendingUpdate } from '../../../resources/js/lib/activate-worker.ts';
import { prepareUpdate } from '../../../resources/js/lib/update-guards.ts';

class WorkerStub extends EventTarget {
    state = 'installing';
    messages: unknown[] = [];
    postMessage(data: unknown) {
        this.messages.push(data);
    }
    transition(state: string) {
        this.state = state;
        this.dispatchEvent(new Event('statechange'));
    }
}

function registration(worker: WorkerStub) {
    return {
        installing: null as WorkerStub | null,
        waiting: null as WorkerStub | null,
        async update() {
            this.installing = worker;
        },
    };
}

test('an Inertia update waits for registration, discovery, installation and activation before reloading', async () => {
    const worker = new WorkerStub();
    const registered = Promise.withResolvers<ServiceWorkerRegistration>();
    let reloads = 0;
    const update = prepareUpdate(
        () => activatePendingUpdate(registered.promise),
        () => true,
    ).then((result) => {
        if (result === 'ready') reloads++;
    });
    await setImmediate();
    assert.equal(reloads, 0);
    registered.resolve(registration(worker) as unknown as ServiceWorkerRegistration);
    await setImmediate();
    assert.equal(reloads, 0);
    assert.deepEqual(worker.messages, []);
    worker.transition('installed');
    worker.transition('activating');
    await setImmediate();
    assert.deepEqual(worker.messages, [{ type: 'ACTIVATE_UPDATE' }]);
    assert.equal(reloads, 0);
    worker.transition('activated');
    await update;
    assert.equal(reloads, 1);
});

test('a waiting worker is activated directly and a failed installation prevents reload', async () => {
    const worker = new WorkerStub();
    worker.transition('installed');
    const current = { ...registration(worker), waiting: worker, update: () => assert.fail('already waiting') };
    const result = activatePendingUpdate(Promise.resolve(current as unknown as ServiceWorkerRegistration));
    await setImmediate();
    assert.equal(worker.messages.length, 1);
    worker.transition('redundant');
    assert.equal(await result, false);
});

test('a stalled installation times out and cannot trigger a late activation', async (context) => {
    context.mock.timers.enable({ apis: ['setTimeout'] });
    const worker = new WorkerStub();
    const current = { ...registration(worker), installing: worker, update: () => assert.fail('already installing') };
    const result = activatePendingUpdate(Promise.resolve(current as unknown as ServiceWorkerRegistration));
    await setImmediate();
    context.mock.timers.tick(120_000);
    assert.equal(await result, false);
    worker.transition('installed');
    assert.deepEqual(worker.messages, []);
});

test('no service worker or an unchanged worker allows normal navigation', async () => {
    assert.equal(await activatePendingUpdate(undefined), true);
    const current = { update: async () => {} };
    assert.equal(await activatePendingUpdate(Promise.resolve(current as unknown as ServiceWorkerRegistration)), true);
});

import assert from 'node:assert/strict';
import test from 'node:test';
import { sidebarAccessChanged, sidebarScheduler } from '../../../resources/js/components/workspace/sidebarRefresh.ts';

test('sidebar follows subscription state, pauses when hidden and catches up once', async (t) => {
    t.mock.timers.enable({ apis: ['setTimeout'] });
    let connected = true;
    let visible = true;
    let calls = 0;
    const scheduler = sidebarScheduler(
        async () => {
            calls++;
        },
        () => visible,
        () => connected,
    );
    scheduler.schedule();
    t.mock.timers.tick(299999);
    assert.equal(calls, 0);
    t.mock.timers.tick(1);
    await Promise.resolve();
    assert.equal(calls, 1);
    connected = false;
    scheduler.schedule();
    t.mock.timers.tick(29999);
    assert.equal(calls, 1);
    t.mock.timers.tick(1);
    await Promise.resolve();
    assert.equal(calls, 2);
    visible = false;
    scheduler.schedule(true);
    t.mock.timers.tick(600000);
    assert.equal(calls, 2);
    visible = connected = true;
    scheduler.schedule(true);
    scheduler.schedule(true);
    t.mock.timers.tick(120);
    await Promise.resolve();
    assert.equal(calls, 3);
    scheduler.stop();
    t.mock.timers.tick(300000);
    assert.equal(calls, 3);
});
test('events during a request cause one follow-up with no concurrent requests', async (t) => {
    t.mock.timers.enable({ apis: ['setTimeout'] });
    let finish = () => {};
    let calls = 0;
    const scheduler = sidebarScheduler(
        () =>
            new Promise<void>((resolve) => {
                calls++;
                finish = resolve;
            }),
        () => true,
        () => true,
    );
    scheduler.schedule(true);
    t.mock.timers.tick(120);
    scheduler.schedule(true);
    scheduler.schedule(true);
    t.mock.timers.tick(300000);
    assert.equal(calls, 1);
    finish();
    await Promise.resolve();
    t.mock.timers.tick(120);
    assert.equal(calls, 2);
    scheduler.stop();
    finish();
});
test('invalidate history for lost grants and permission changes, not renamed workspaces', () => {
    const previous = {
        workspaces: [{ id: 1, role: 'editor' }],
        sharedArticles: [{ id: 3, permission: 'view', show_properties: true }],
    };
    assert.equal(
        sidebarAccessChanged(previous, { ...previous, workspaces: [{ id: 1, role: 'editor', name: 'new' }] }),
        false,
    );
    assert.equal(sidebarAccessChanged(previous, { ...previous, workspaces: [{ id: 1, role: 'viewer' }] }), true);
    assert.equal(sidebarAccessChanged(previous, { ...previous, sharedArticles: [] }), true);
    assert.equal(
        sidebarAccessChanged(previous, {
            ...previous,
            sharedArticles: [{ id: 3, permission: 'view', show_properties: false }],
        }),
        true,
    );
});

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { setTimeout as delay } from 'node:timers/promises';
import { calendarRefresh, calendarRequest } from '../../../resources/js/components/calendar/calendarRequests.ts';
import { createChartSources } from '../../../resources/js/components/editor/chartSource.ts';
import { backgroundSignal } from '../../../resources/js/lib/backgroundSignal.ts';
import { channelPool } from '../../../resources/js/lib/channelPool.ts';
import { createRequestCache } from '../../../resources/js/lib/requestCache.ts';

test('private channels survive until the last release and can be reopened', () => {
    const left: string[] = [];
    const acquire = channelPool(
        (name) => ({ name }),
        (name) => left.push(name),
    );
    const a = acquire('collections.1');
    const b = acquire('collections.1');
    const c = acquire('documents.1');
    assert.equal(a.channel, b.channel);
    a.release();
    a.release();
    c.release();
    assert.deepEqual(left, ['documents.1']);
    b.release();
    assert.deepEqual(left, ['documents.1', 'collections.1']);
    assert.notEqual(acquire('collections.1').channel, a.channel);
});

test('charts share a snapshot, coalesce changes, respect expiry and release pending work', async () => {
    let now = 0;
    const subscribe = createChartSources<number>(() => now);
    let refresh!: (force: boolean) => void;
    let stopped = 0;
    const watch = (fn: typeof refresh) => {
        refresh = fn;
        return () => stopped++;
    };
    const requests: AbortSignal[] = [];
    const load = async (signal: AbortSignal) => requests.push(signal);
    const received: (number | null)[] = [];
    const stop = subscribe('team:3', load, watch, (s) => received.push(s.data));
    const stopSecond = subscribe('team:3', load, watch, () => {});
    refresh(true);
    refresh(true);
    assert.equal(requests.length, 1);
    await delay(0);
    assert.deepEqual(received, [null, 2]);
    refresh(false);
    assert.equal(requests.length, 2);
    now = 60000;
    refresh(false);
    assert.equal(requests.length, 3);
    stop();
    assert.equal(requests[2].aborted, false);
    stopSecond();
    assert.equal(stopped, 1);
    assert.equal(requests[2].aborted, true);
});

test('calendar reads share three slots, isolate failures and skip cancelled queued work', async () => {
    const controller = new AbortController();
    let peak = 0;
    let running = 0;
    const tasks = Array.from({ length: 8 }, (_, n) =>
        calendarRequest(controller.signal, async () => {
            peak = Math.max(peak, ++running);
            await delay(1);
            running--;
            if (n === 2) throw new Error('offline');
            return n;
        }),
    );
    const cancelled = new AbortController();
    let ran = false;
    const queued = calendarRequest(cancelled.signal, async () => {
        ran = true;
    });
    cancelled.abort();
    await assert.rejects(queued, { name: 'AbortError' });
    const results = await Promise.allSettled(tasks);
    assert.equal(ran, false);
    assert.equal(peak, 3);
    assert.equal(results.filter((result) => result.status === 'fulfilled').length, 7);
    assert.equal(results[2].status, 'rejected');
});

test('shared loads cancel only when unused and stale work cannot overwrite a retry', async () => {
    const cache = createRequestCache<string>(60000);
    const a = new AbortController();
    const b = new AbortController();
    let pending!: AbortSignal;
    let finish!: (value: string) => void;
    const start = (signal: AbortSignal) =>
        new Promise<string>((resolve) => {
            pending = signal;
            finish = resolve;
        });
    const first = cache.load('a', start, a.signal);
    const second = cache.load('a', start, b.signal);
    await Promise.resolve();
    a.abort();
    await assert.rejects(first, { name: 'AbortError' });
    assert.equal(pending.aborted, false);
    b.abort();
    await assert.rejects(second, { name: 'AbortError' });
    assert.equal(pending.aborted, true);
    await cache.load('a', async () => 'new');
    finish('old');
    await delay(0);
    assert.equal(cache.read('a'), 'new');
});

test('background reads respect parent cancellation and deadlines', async () => {
    const parent = new AbortController();
    const signal = backgroundSignal(parent.signal);
    parent.abort();
    assert.equal(signal.aborted, true);
    const timeout = backgroundSignal(undefined, 1);
    await delay(10);
    assert.equal(timeout.reason.name, 'TimeoutError');
});

test('document images and uploaded icons defer loading except for original print images', () => {
    const source = (file: string) =>
        readFileSync(new URL(`../../../resources/js/components/${file}`, import.meta.url), 'utf8');
    assert.match(source('editor/plugins/image-kit.tsx'), /<img\s+loading="lazy"/);
    assert.match(source('editor/static/image-base-kit.tsx'), /loading=\{context.original \? 'eager' : 'lazy'\}/);
    assert.match(source('tree/ArticleIcon.tsx'), /loading = 'lazy'/);
    assert.match(source('workspace/WorkspaceIcon.tsx'), /<img loading="lazy"/);
    assert.match(source('views/CollectionIcon.tsx'), /<img loading="lazy"/);
});

test('calendar resume merges focus events and skips hidden or unmounted views', async () => {
    const win = Object.assign(new EventTarget(), { setInterval, clearInterval, setTimeout, clearTimeout });
    const doc = Object.assign(new EventTarget(), { hidden: true });
    Object.assign(globalThis, { window: win, document: doc });
    let count = 0;
    const stop = calendarRefresh(() => count++, 1);
    try {
        win.dispatchEvent(new Event('focus'));
        await delay(5);
        assert.equal(count, 0);
        doc.hidden = false;
        doc.dispatchEvent(new Event('visibilitychange'));
        win.dispatchEvent(new Event('focus'));
        await delay(5);
        assert.equal(count, 1);
        win.dispatchEvent(new Event('focus'));
        stop();
        await delay(5);
        assert.equal(count, 1);
    } finally {
        stop();
        Reflect.deleteProperty(globalThis, 'window');
        Reflect.deleteProperty(globalThis, 'document');
    }
});

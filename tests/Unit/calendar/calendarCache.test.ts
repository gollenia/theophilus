import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createCalendarCache } from '../../../resources/js/components/calendar/calendarCache.ts';

test('shares in-flight requests and reuses cached values until expiration', async () => {
    let now = 0;
    let requests = 0;
    const cache = createCalendarCache<string[]>(300_000, () => now);
    const fetch = async () => {
        requests++;
        return ['Termin'];
    };
    const [first, second] = await Promise.all([cache.load('user:1', fetch), cache.load('user:1', fetch)]);
    assert.deepEqual(first, ['Termin']);
    assert.deepEqual(second, ['Termin']);
    assert.equal(requests, 1);
    now = 299_999;
    assert.deepEqual(await cache.load('user:1', fetch), ['Termin']);
    assert.equal(requests, 1);
    now = 300_000;
    assert.deepEqual(cache.read('user:1'), ['Termin']);
    await cache.load('user:1', fetch);
    assert.equal(requests, 2);
    assert.equal(cache.read('user:2'), undefined);
});

test('failed loads can retry and cleared requests cannot repopulate the cache', async () => {
    const cache = createCalendarCache<string>(300_000);
    await assert.rejects(
        cache.load('user:1', async () => {
            throw new Error('offline');
        }),
    );
    assert.equal(await cache.load('user:1', async () => 'ok'), 'ok');
    cache.clear();
    let resolve: (value: string) => void = () => {};
    const pending = cache.load(
        'user:1',
        () =>
            new Promise<string>((done) => {
                resolve = done;
            }),
    );
    await Promise.resolve();
    cache.clear();
    resolve('old');
    assert.equal(await pending, 'old');
    assert.equal(cache.read('user:1'), undefined);
    assert.equal(await cache.load('user:1', async () => 'new'), 'new');
});

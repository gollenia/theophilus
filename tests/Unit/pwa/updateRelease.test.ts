import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { backgroundRefresh } from '../../../resources/js/lib/background-refresh.ts';
import { loadRelease, parseRelease } from '../../../resources/js/lib/update-release.ts';
import { releaseNotes } from '../../../scripts/release-notes.ts';

const notes = '### Neu\n\n- Eine Änderung';
const release = { version: 'v1.2.3', notes };
const section = `## [v1.2.3](url) – 2026-12-28\n\n${notes}`;

test('only the exact tagged section is packaged, including its subheadings', () => {
    const source = `## [v1.2.30](url)\nOther\n${section}\n\n## [v1.2.2](url)\nOld`;
    assert.deepEqual(releaseNotes('v1.2.3', source), release);
    assert.deepEqual(releaseNotes('v1.2.3', section.replaceAll('\n', '\r\n'))?.notes.replaceAll('\r', ''), notes);
    assert.equal(releaseNotes(undefined, source), null);
    assert.throws(() => releaseNotes('v1.2.4', source));
    assert.throws(() => releaseNotes('v1.2.3', `${section}\n${section}`));
    assert.throws(() => releaseNotes('v1.2.3', '## [v1.2.3](url)\n\n'));
    const changelog = readFileSync('CHANGELOG.md', 'utf8');
    for (const [, version] of changelog.matchAll(/^## \[(v\d+\.\d+\.\d+)\]/gm)) {
        assert.equal(releaseNotes(version, changelog)?.version, version);
    }
});

test('the waiting worker provides the staged version without contacting the server', async (t) => {
    const fetch = t.mock.method(globalThis, 'fetch', () => Promise.reject(new Error('offline')));
    const worker = {
        postMessage(message: unknown, [port]: MessagePort[]) {
            assert.deepEqual(message, { type: 'GET_RELEASE' });
            port.postMessage(release);
            port.close();
        },
    } as unknown as ServiceWorker;
    assert.deepEqual(await loadRelease(worker, 'v1.2.2'), release);
    assert.equal(fetch.mock.callCount(), 0);
    assert.equal(await loadRelease(undefined, 'v1.2.2'), null);
});

test('a navigation update reads fresh local notes and tolerates missing or stale metadata', async (t) => {
    const fetch = t.mock.method(globalThis, 'fetch', async () => Response.json(release));
    assert.deepEqual(await loadRelease(undefined, 'v1.2.2'), release);
    assert.equal(fetch.mock.calls[0].arguments[0], '/build/release.json');
    assert.equal(fetch.mock.calls[0].arguments[1]?.cache, 'no-store');
    assert.equal(parseRelease(release, release.version), null);
    assert.equal(parseRelease({ version: 'v1.2.3', notes: '' }, ''), null);
    fetch.mock.mockImplementation(async () => new Response('404 page not found', { status: 404 }));
    assert.equal(await loadRelease(undefined, 'v1.2.2'), null);
});

test('automatic refreshes retry gateway failures but preserve application and authorization errors', () => {
    let retries = 0;
    const refresh = backgroundRefresh(() => {
        retries++;
    });
    const proxy = { status: 404, headers: { 'content-type': 'text/plain; charset=utf-8' }, data: '404 page not found' };
    for (const status of [404, 502, 503, 504]) assert.equal(refresh.onHttpException({ ...proxy, status }), false);
    assert.equal(refresh.onNetworkError(), false);
    for (const status of [401, 403, 419, 422, 500])
        assert.equal(refresh.onHttpException({ ...proxy, status }), undefined);
    assert.equal(refresh.onHttpException({ ...proxy, headers: { 'content-type': 'text/html' } }), undefined);
    assert.equal(refresh.onHttpException({ ...proxy, status: 503, headers: { 'x-inertia': 'true' } }), undefined);
    assert.equal(retries, 5);
});

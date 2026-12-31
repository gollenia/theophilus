import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import vm from 'node:vm';

const source = await readFile(new URL('../../../public/service-worker.js', import.meta.url), 'utf8');

function worker({ failPrecache = false, failNetwork = false } = {}) {
    const listeners = new Map();
    const stores = new Map();
    const calls = [];
    const self = {
        THEOPHILUS_ASSETS: {
            version: 'new', entry: '/build/assets/app-new.js', files: ['/build/assets/app-new.js'],
        },
        location: { origin: 'https://app.example' },
        clients: { matchAll: async () => [], claim: async () => { calls.push(['claim']); } },
        addEventListener: (name, callback) => listeners.set(name, callback),
    };
    const caches = {
        keys: async () => [...stores.keys()],
        delete: async (name) => stores.delete(name),
        open: async (name) => {
            if (!stores.has(name)) stores.set(name, new Map());
            const store = stores.get(name);
            return {
                addAll: async (files) => {
                    calls.push(['precache', ...files]);
                    if (failPrecache) throw new Error('precache failed');
                },
                match: async (request) => store.get(request.url),
                put: async (request, response) => store.set(request.url, response),
            };
        },
    };
    const fetch = async (request) => {
        calls.push(['fetch', request.url]);
        if (failNetwork) throw new Error('offline');
        return { ok: true, type: 'basic', redirected: false, headers: new Headers({ 'content-type': 'text/javascript' }), clone() { return this; } };
    };
    vm.runInNewContext(source, { self, caches, fetch, URL, Response, importScripts() {} });
    return { listeners, stores, calls, self };
}

function dispatchFetch(instance, url, method = 'GET', mode = 'cors') {
    let response;
    instance.listeners.get('fetch')({ request: { url, method, mode }, respondWith: (promise) => { response = promise; } });
    return response;
}

test('only caches application build assets, leaving API and external requests untouched', async () => {
    const instance = worker();
    assert.equal(dispatchFetch(instance, 'https://app.example/d/123'), undefined);
    assert.equal(dispatchFetch(instance, 'https://app.example/build/assets/app.js', 'POST'), undefined);
    assert.equal(dispatchFetch(instance, 'https://other.example/build/assets/app.js'), undefined);
    const url = 'https://app.example/build/assets/app.js';
    await dispatchFetch(instance, url);
    await dispatchFetch(instance, url);
    assert.deepEqual(instance.calls, [['fetch', url]]);
});

test('a failed navigation returns a connection message without cached personal data', async () => {
    const instance = worker({ failNetwork: true });
    const response = await dispatchFetch(instance, 'https://app.example/d/123', 'GET', 'navigate');
    assert.equal(response.status, 503);
    const html = await response.text();
    assert.match(html, /Keine Verbindung/);
    assert.doesNotMatch(html, /offline-root|offline\.js/);
});

test('navigation requests reach the server when online', async () => {
    const instance = worker();
    await dispatchFetch(instance, 'https://app.example/d/123', 'GET', 'navigate');
    assert.deepEqual(instance.calls, [['fetch', 'https://app.example/d/123']]);
});

test('serves an old version from its cache after a new worker takes over', async () => {
    const instance = worker();
    const url = 'https://app.example/build/assets/old-chunk.js';
    const response = { old: true };
    instance.stores.set('theophilus-assets-old', new Map([[url, response]]));
    assert.equal(await dispatchFetch(instance, url), response);
    assert.deepEqual(instance.calls, []);
});

test('keeps older caches while other tabs exist and removes them when no tabs remain', async () => {
    const instance = worker();
    instance.stores.set('theophilus-assets-old', new Map());
    instance.stores.set('theophilus-assets-new', new Map());
    instance.stores.set('unrelated', new Map());
    instance.self.clients.matchAll = async () => [{}];
    let completion;
    instance.listeners.get('activate')({ waitUntil: (promise) => { completion = promise; } });
    await completion;
    assert.equal(instance.stores.has('theophilus-assets-old'), true);
    assert.deepEqual(instance.calls, [['claim']]);
    instance.self.clients.matchAll = async () => [];
    instance.listeners.get('activate')({ waitUntil: (promise) => { completion = promise; } });
    await completion;
    assert.equal(instance.stores.has('theophilus-assets-old'), false);
    assert.equal(instance.stores.has('unrelated'), true);
});

test('installation precaches the versioned entry files', async () => {
    const instance = worker();
    let completion;
    instance.listeners.get('install')({ waitUntil: (promise) => { completion = promise; } });
    await completion;
    assert.equal(instance.calls[0][0], 'precache');
    assert.equal(instance.calls[0][1], '/build/assets/app-new.js');
});

test('a failed download prevents installation without deleting the previous cache', async () => {
    const instance = worker({ failPrecache: true });
    instance.stores.set('theophilus-assets-old', new Map());
    let completion;
    instance.listeners.get('install')({ waitUntil: (promise) => { completion = promise; } });
    await assert.rejects(completion, /precache failed/);
    assert.equal(instance.stores.has('theophilus-assets-old'), true);
});

test('activates a waiting worker only on an explicit update request', async () => {
    const instance = worker();
    let activated = false;
    instance.self.skipWaiting = async () => { activated = true; };
    let completion;
    instance.listeners.get('message')({ data: { type: 'OTHER' }, waitUntil: (promise) => { completion = promise; } });
    assert.equal(activated, false);
    instance.listeners.get('message')({ data: { type: 'ACTIVATE_UPDATE' }, waitUntil: (promise) => { completion = promise; } });
    await completion;
    assert.equal(activated, true);
});

test('clicking an inbox notification focuses an existing tab and opens the inbox', async () => {
    const instance = worker();
    const calls = [];
    instance.self.clients.matchAll = async () => [{
        url: 'https://app.example/d/123',
        focus: async () => calls.push('focus'),
        postMessage: (message) => calls.push(message.type),
    }];
    let completion;
    instance.listeners.get('notificationclick')({
        notification: { data: { type: 'theophilus-inbox' }, close: () => calls.push('close') },
        waitUntil: (promise) => { completion = promise; },
    });
    await completion;
    assert.deepEqual(calls, ['close', 'focus', 'OPEN_INBOX_FROM_NOTIFICATION']);
});

test('clicking an inbox notification opens a tab if none is available', async () => {
    const instance = worker();
    let opened;
    instance.self.clients.openWindow = async (url) => { opened = url; };
    let completion;
    instance.listeners.get('notificationclick')({
        notification: { data: { type: 'theophilus-inbox' }, close() {} },
        waitUntil: (promise) => { completion = promise; },
    });
    await completion;
    assert.equal(opened, '/inbox');
});

test('a waiting worker reports its own release without activating', () => {
    const instance = worker();
    const release = { version: 'v1.2.3', notes: '- Neu' };
    instance.self.THEOPHILUS_ASSETS.release = release;
    let reply;
    instance.listeners.get('message')({
        data: { type: 'GET_RELEASE' },
        ports: [{ postMessage(value) { reply = value; } }],
    });
    assert.equal(reply, release);
    assert.deepEqual(instance.calls, []);
});

test('reads the active cache before older versions even when both contain a file', async () => {
    const instance = worker();
    const url = 'https://app.example/build/assets/common.js';
    instance.stores.set('theophilus-assets-old', new Map([[url, 'old']]));
    instance.stores.set('theophilus-assets-new', new Map([[url, 'new']]));
    assert.equal(await dispatchFetch(instance, url), 'new');
    assert.deepEqual(instance.calls, []);
});

test('only prunes earlier builds once every remaining client confirms the current entry', async () => {
    const instance = worker();
    for (const name of ['old', 'new', 'installing']) instance.stores.set('theophilus-assets-' + name, new Map());
    const tabs = [{ id: 'one' }, { id: 'two' }];
    instance.self.clients.matchAll = async () => tabs;
    async function report(source, entry) {
        let completion;
        instance.listeners.get('message')({
            data: { type: 'CLIENT_ENTRY', entry }, source,
            waitUntil(promise) { completion = promise; },
        });
        await completion;
    }
    await report(tabs[0], '/build/assets/app-new.js');
    assert.equal(instance.stores.size, 3);
    await report(tabs[1], '/build/assets/app-old.js');
    assert.equal(instance.stores.size, 3);
    tabs.pop();
    await report(tabs[0], '/build/assets/app-new.js');
    assert.deepEqual([...instance.stores.keys()], ['theophilus-assets-new', 'theophilus-assets-installing']);
});

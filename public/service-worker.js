/* global THEOPHILUS_ASSETS */
importScripts('/build/service-worker-version.js');

const cacheName = `theophilus-assets-${self.THEOPHILUS_ASSETS.version}`;

function offlinePage() {
    return new Response(
        '<!doctype html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Keine Verbindung – Theophilus</title></head><body><main><h1>Keine Verbindung</h1><p>Theophilus konnte den Server nicht erreichen. Bitte prüfe deine Verbindung und versuche es erneut.</p><form method="get"><button type="submit">Erneut versuchen</button></form></main></body></html>',
        { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } },
    );
}

self.addEventListener('install', (event) => {
    event.waitUntil(caches.open(cacheName).then((cache) => cache.addAll(self.THEOPHILUS_ASSETS.files)));
});

self.addEventListener('message', (event) => {
    if (event.data?.type === 'CLIENT_ENTRY' && event.source?.id) {
        clientEntries.set(event.source.id, event.data.entry);
        event.waitUntil(cleanupAssets());
    }
    if (event.data?.type === 'GET_RELEASE') event.ports[0]?.postMessage(self.THEOPHILUS_ASSETS.release);
    if (event.data?.type === 'ACTIVATE_UPDATE') event.waitUntil(self.skipWaiting());
});

// Unknown or older tabs can still request chunks from a previous build.
const clientEntries = new Map();
async function cleanupAssets() {
    const names = await caches.keys();
    const current = names.indexOf(cacheName);
    // A newer worker may already be installing. Only consider earlier caches.
    if (current < 0) return;
    const older = names.slice(0, current)
        .filter((name) => name.startsWith('theophilus-assets-'));
    const clients = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const ids = new Set(clients.map((client) => client.id));
    for (const id of clientEntries.keys()) if (!ids.has(id)) clientEntries.delete(id);
    if (!older.length) return;
    for (const client of clients) {
        if (!clientEntries.has(client.id)) client.postMessage?.({ type: 'REPORT_ENTRY' });
    }
    if (clients.some((client) => !clientEntries.has(client.id) ||
        clientEntries.get(client.id) !== self.THEOPHILUS_ASSETS.entry)) return;
    await Promise.all(older.map((name) => caches.delete(name)));
}

self.addEventListener('activate', (event) => {
    event.waitUntil(self.clients.claim().then(cleanupAssets));
});

self.addEventListener('notificationclick', (event) => {
    if (event.notification.data?.type !== 'theophilus-inbox') return;
    event.notification.close();
    event.waitUntil(
        (async () => {
            const clients = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
            const client = clients.find((windowClient) => new URL(windowClient.url).origin === self.location.origin);
            if (client) {
                await client.focus();
                client.postMessage({ type: 'OPEN_INBOX_FROM_NOTIFICATION' });
            } else {
                await self.clients.openWindow('/inbox');
            }
        })(),
    );
});

self.addEventListener('fetch', (event) => {
    const request = event.request;
    const url = new URL(request.url);
    if (request.mode === 'navigate' && url.origin === self.location.origin) {
        event.respondWith(fetch(request).catch(() => offlinePage()));
        return;
    }
    if (
        request.method !== 'GET' ||
        url.origin !== self.location.origin ||
        !url.pathname.startsWith('/build/assets/') ||
        !/\.(?:js|css|woff2?|ttf|otf)$/.test(url.pathname)
    ) return;

    event.respondWith(
        (async () => {
            try {
                const current = await (await caches.open(cacheName)).match(request);
                if (current) return current;
                for (const name of (await caches.keys()).reverse()) {
                    if (name === cacheName) continue;
                    if (!name.startsWith('theophilus-assets-')) continue;
                    const cached = await (await caches.open(name)).match(request);
                    if (cached) return cached;
                }
            } catch { /* Continue without cache when storage is unavailable. */ }
            const response = await fetch(request);
            const contentType = response.headers.get('content-type') ?? '';
            if (response.ok && response.type === 'basic' && !response.redirected && !contentType.includes('text/html')) {
                try {
                    const cache = await caches.open(cacheName);
                    await cache.put(request, response.clone());
                } catch { /* Loading the resource does not depend on available cache space. */ }
            }
            return response;
        })(),
    );
});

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
    if (event.data?.type === 'GET_RELEASE') event.ports[0]?.postMessage(self.THEOPHILUS_ASSETS.release);
    if (event.data?.type === 'ACTIVATE_UPDATE') event.waitUntil(self.skipWaiting());
});

self.addEventListener('activate', (event) => {
    event.waitUntil(
        (async () => {
            // Existing tabs may still need files from their original build.
            const clients = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
            if (clients.length === 0) {
                const names = await caches.keys();
                await Promise.all(
                    names.filter((name) => name.startsWith('theophilus-assets-') && name !== cacheName)
                        .map((name) => caches.delete(name)),
                );
            }
            await self.clients.claim();
        })(),
    );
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
                for (const name of await caches.keys()) {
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

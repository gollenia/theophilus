import { router } from '@inertiajs/react';
import { renderUpdatePrompt, type UpdatePrompt } from '@/components/application-update';
import { activatePendingUpdate } from './activate-worker';
import { prepareUpdate } from './update-guards';
import { loadRelease, type UpdateRelease } from './update-release';

let reason: UpdatePrompt['reason'] = 'available';
let state: UpdatePrompt['state'] = 'ready';
let release: UpdateRelease | null = null;
let requestId = 0;
let destination: string | null = null;
let registration: Promise<ServiceWorkerRegistration | null> | undefined;

function render() {
    renderUpdatePrompt({
        reason,
        release,
        state,
        apply: applyUpdate,
        defer: () => {
            destination = null;
            reason = 'available';
            state = 'deferred';
            render();
        },
        reopen: () => {
            state = 'ready';
            render();
        },
    });
}

function showUpdate(next: UpdatePrompt['reason'], url?: string, worker?: ServiceWorker) {
    if (state === 'updating') return;
    if (next === 'available' && (state !== 'ready' || reason !== 'available')) return;
    if (next === 'load' && reason === 'navigation') return;
    const id = ++requestId;
    void loadRelease(worker, import.meta.env.THEOPHILUS_VERSION).then((result) => {
        if (id !== requestId) return;
        release = result;
        render();
    });
    release = null;
    reason = next;
    destination = url ?? null;
    state = 'ready';
    render();
}

async function applyUpdate() {
    if (state === 'updating') return;
    state = 'updating';
    render();
    try {
        const result = await prepareUpdate(
            () => activatePendingUpdate(registration),
            () => navigator.onLine,
        );
        if (result !== 'ready') {
            state = result;
            render();
            return;
        }
        if (destination && destination.split('#')[0] !== window.location.href.split('#')[0]) {
            window.location.assign(destination);
        } else {
            if (destination && destination !== window.location.href)
                window.history.replaceState(window.history.state, '', destination);
            window.location.reload();
        }
    } catch {
        state = 'failed';
        render();
    }
}

export function registerServiceWorker(entryUrl: string) {
    if (!import.meta.env.PROD) return;

    router.on('location', (event) => {
        if (!event.detail.versionChange) return;
        event.preventDefault();
        showUpdate('navigation', event.detail.url.href);
    });

    window.addEventListener('vite:preloadError', () => {
        if (navigator.onLine) {
            showUpdate('load');
        }
    });

    if (!('serviceWorker' in navigator)) return;
    const reportBuild = () =>
        navigator.serviceWorker.controller?.postMessage({ type: 'CLIENT_ENTRY', entry: new URL(entryUrl).pathname });
    navigator.serviceWorker.addEventListener('controllerchange', reportBuild);
    navigator.serviceWorker.addEventListener('message', (event) => {
        if (event.data?.type === 'REPORT_ENTRY') reportBuild();
    });
    reportBuild();
    registration = navigator.serviceWorker
        .register('/service-worker.js', { updateViaCache: 'none' })
        .then((currentRegistration) => {
            if (currentRegistration.waiting && navigator.serviceWorker.controller)
                showUpdate('available', undefined, currentRegistration.waiting);
            currentRegistration.addEventListener('updatefound', () => {
                const installing = currentRegistration.installing;
                installing?.addEventListener('statechange', () => {
                    if (installing.state === 'installed' && navigator.serviceWorker.controller)
                        showUpdate('available', undefined, installing);
                });
            });
            const check = () => {
                if (state !== 'updating' && document.visibilityState === 'visible')
                    void currentRegistration.update().catch(() => {});
            };
            document.addEventListener('visibilitychange', check);
            window.addEventListener('online', check);
            window.setInterval(check, 30 * 60 * 1000);
            return currentRegistration;
        })
        .catch(() => {
            // The application remains usable when service workers are unavailable.
            return null;
        });
}

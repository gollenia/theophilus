import { router } from '@inertiajs/react';
import { renderUpdatePrompt, type UpdatePrompt } from '@/components/application-update';
import { prepareUpdate } from './update-guards';

let reason: UpdatePrompt['reason'] = 'available';
let state: UpdatePrompt['state'] = 'ready';
let destination: string | null = null;
let registration: ServiceWorkerRegistration | null = null;

function activateUpdate(worker: ServiceWorker): Promise<boolean> {
    return new Promise((resolve) => {
        const timer = window.setTimeout(() => finish(false), 10000);
        function finish(success: boolean) {
            window.clearTimeout(timer);
            worker.removeEventListener('statechange', onStateChange);
            resolve(success);
        }
        function onStateChange() {
            if (worker.state === 'activated') finish(true);
            else if (worker.state === 'redundant') finish(false);
        }
        worker.addEventListener('statechange', onStateChange);
        worker.postMessage({ type: 'ACTIVATE_UPDATE' });
        onStateChange();
    });
}

function render() {
    renderUpdatePrompt({
        reason,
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

function showUpdate(next: UpdatePrompt['reason'], url?: string) {
    if (state === 'updating') return;
    if (next === 'available' && (state !== 'ready' || reason !== 'available')) return;
    if (next === 'load' && reason === 'navigation') return;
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
            () => {
                const worker = registration?.waiting;
                return worker ? activateUpdate(worker) : Promise.resolve(true);
            },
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

export function registerServiceWorker() {
    if (!import.meta.env.PROD) return;

    router.on('location', (event) => {
        if (!event.detail.versionChange) return;
        event.preventDefault();
        showUpdate('navigation', event.detail.url.href);
    });

    window.addEventListener('vite:preloadError', () => {
        if (navigator.onLine) {
            showUpdate('load');
            void registration?.update().catch(() => {});
        }
    });

    if (!('serviceWorker' in navigator)) return;
    void navigator.serviceWorker
        .register('/service-worker.js', { updateViaCache: 'none' })
        .then((currentRegistration) => {
            registration = currentRegistration;
            if (currentRegistration.waiting && navigator.serviceWorker.controller) showUpdate('available');
            currentRegistration.addEventListener('updatefound', () => {
                const installing = currentRegistration.installing;
                installing?.addEventListener('statechange', () => {
                    if (installing.state === 'installed' && navigator.serviceWorker.controller) showUpdate('available');
                });
            });
            const check = () => {
                if (document.visibilityState === 'visible') void currentRegistration.update().catch(() => {});
            };
            document.addEventListener('visibilitychange', check);
            window.addEventListener('online', check);
            window.setInterval(check, 30 * 60 * 1000);
        })
        .catch(() => {
            // The application remains usable when service workers are unavailable.
        });
}

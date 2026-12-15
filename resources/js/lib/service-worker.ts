import { router } from '@inertiajs/react';
import { toast } from '@/components/ui/sonner';
import { canApplyUpdate } from './update-guards';

const toastId = 'application-update';
let destination: string | null = null;
let updating = false;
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

function showUpdate(title = 'Eine neue Version ist verfügbar') {
    toast.info(title, {
        id: toastId,
        duration: Number.POSITIVE_INFINITY,
        action: {
            label: 'Aktualisieren',
            onClick: () => {
                void applyUpdate();
            },
        },
    });
}

async function applyUpdate() {
    if (updating) return;
    updating = true;
    try {
        if (!(await canApplyUpdate())) {
            toast.warning('Aktualisierung noch nicht möglich', {
                description: 'Bitte beende laufende Aufnahmen und speichere offene Änderungen.',
            });
            showUpdate();
            return;
        }
        if (registration?.waiting && !(await activateUpdate(registration.waiting))) {
            toast.warning('Die Aktualisierung konnte nicht vorbereitet werden. Bitte versuche es erneut.');
            showUpdate();
            return;
        }
        if (!(await canApplyUpdate())) {
            toast.warning('Aktualisierung noch nicht möglich', {
                description: 'Bitte beende laufende Aufnahmen und speichere offene Änderungen.',
            });
            showUpdate();
            return;
        }
        if (destination) window.location.assign(destination);
        else window.location.reload();
    } catch {
        toast.warning('Die Aktualisierung konnte nicht vorbereitet werden. Bitte versuche es erneut.');
        showUpdate();
    } finally {
        updating = false;
    }
}

export function registerServiceWorker() {
    if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;

    router.on('location', (event) => {
        if (!event.detail.versionChange) return;
        event.preventDefault();
        destination = event.detail.url.href;
        showUpdate();
    });

    window.addEventListener('vite:preloadError', () => {
        if (navigator.onLine) {
            showUpdate('Ein Teil der Anwendung konnte nicht geladen werden');
            void registration?.update().catch(() => {});
        }
    });

    void navigator.serviceWorker
        .register('/service-worker.js', { updateViaCache: 'none' })
        .then((currentRegistration) => {
            registration = currentRegistration;
            if (currentRegistration.waiting && navigator.serviceWorker.controller) showUpdate();
            currentRegistration.addEventListener('updatefound', () => {
                const installing = currentRegistration.installing;
                installing?.addEventListener('statechange', () => {
                    if (installing.state === 'installed' && navigator.serviceWorker.controller) showUpdate();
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

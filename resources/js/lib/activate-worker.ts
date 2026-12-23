type Registration = Promise<ServiceWorkerRegistration | null> | undefined;

function pendingWorker(registration: ServiceWorkerRegistration) {
    return (
        registration.installing ??
        registration.waiting ??
        (registration.active?.state === 'activating' ? registration.active : null)
    );
}

// Inertia can detect a deployment before the browser even starts installing its worker.
async function findUpdate(registration: Registration) {
    const current = await registration;
    if (!current) return null;
    const pending = pendingWorker(current);
    if (pending) return pending;
    await current.update();
    return pendingWorker(current);
}

export async function activatePendingUpdate(registration: Registration): Promise<boolean> {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const controller = new AbortController();
    const timeout = new Promise<false>((resolve) => {
        timer = setTimeout(() => resolve(false), 120_000);
    });
    try {
        const pending = await Promise.race([findUpdate(registration), timeout]);
        if (pending === false) return false;
        if (!pending) return true;
        const activated = new Promise<boolean>((resolve, reject) => {
            let requested = false;
            const onChange = () => {
                if (pending.state === 'activated') resolve(true);
                else if (pending.state === 'redundant') resolve(false);
                else if (pending.state === 'installed' && !requested) {
                    requested = true;
                    try {
                        pending.postMessage({ type: 'ACTIVATE_UPDATE' });
                    } catch (error) {
                        reject(error);
                    }
                }
            };
            pending.addEventListener('statechange', onChange, { signal: controller.signal });
            onChange();
        });
        return await Promise.race([activated, timeout]);
    } finally {
        clearTimeout(timer);
        controller.abort();
    }
}

export type UpdateRelease = { version: string; notes: string };

export function parseRelease(value: unknown, current: string): UpdateRelease | null {
    if (!value || typeof value !== 'object' || !('version' in value) || !('notes' in value)) return null;
    const { version, notes } = value;
    if (typeof version !== 'string' || version === current || !/^v\d+\.\d+\.\d+$/.test(version)) return null;
    if (typeof notes !== 'string' || !notes.trim()) return null;
    return { version, notes };
}

async function workerRelease(worker: ServiceWorker): Promise<unknown> {
    const { port1, port2 } = new MessageChannel();
    let timeout: ReturnType<typeof setTimeout> | undefined;
    try {
        return await new Promise((resolve) => {
            timeout = setTimeout(() => resolve(undefined), 1500);
            port1.onmessage = (event) => resolve(event.data);
            worker.postMessage({ type: 'GET_RELEASE' }, [port2]);
        });
    } finally {
        clearTimeout(timeout);
        port1.close();
    }
}

export async function loadRelease(worker: ServiceWorker | undefined, current: string): Promise<UpdateRelease | null> {
    // The waiting worker knows exactly which release is staged, even offline.
    if (worker) {
        const staged = await workerRelease(worker).catch(() => undefined);
        if (staged !== undefined) return parseRelease(staged, current);
    }
    // A version mismatch or a missing chunk can precede worker installation.
    try {
        const response = await fetch('/build/release.json', { cache: 'no-store', signal: AbortSignal.timeout(5000) });
        return response.ok ? parseRelease(await response.json(), current) : null;
    } catch {
        return null;
    }
}

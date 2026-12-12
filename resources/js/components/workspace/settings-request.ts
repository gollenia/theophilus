export async function settingsRequest(
    url: string,
    method: 'POST' | 'PUT' | 'PATCH' | 'DELETE',
    data?: unknown,
): Promise<void> {
    const body = data instanceof FormData ? data : data === undefined ? undefined : JSON.stringify(data);
    const response = await fetch(url, {
        method,
        headers: {
            Accept: 'application/json',
            'X-Requested-With': 'XMLHttpRequest',
            'X-CSRF-TOKEN': document.querySelector<HTMLMetaElement>('meta[name="csrf-token"]')?.content ?? '',
            ...(body && !(body instanceof FormData) ? { 'Content-Type': 'application/json' } : {}),
        },
        body,
    });
    if (!response.ok || new URL(response.url).pathname === '/login') {
        let errors: Record<string, string[]> = {};
        if (response.status === 422) errors = (await response.json()).errors ?? {};
        throw new SettingsRequestError(errors);
    }
}

export class SettingsRequestError extends Error {
    errors: Record<string, string[]>;

    constructor(errors: Record<string, string[]>) {
        super('Die Einstellung konnte nicht gespeichert werden.');
        this.errors = errors;
    }
}

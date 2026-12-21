export async function request<T>(
    route: { url: string; method: string },
    data?: unknown,
    signal?: AbortSignal,
): Promise<T> {
    const multipart = data instanceof FormData;
    const response = await fetch(route.url, {
        signal,
        method: route.method.toUpperCase(),
        headers: {
            Accept: 'application/json',
            'X-Requested-With': 'XMLHttpRequest',
            'X-CSRF-TOKEN': document.querySelector<HTMLMetaElement>('meta[name="csrf-token"]')?.content ?? '',
            ...(!multipart && data ? { 'Content-Type': 'application/json' } : {}),
        },
        body: multipart ? data : JSON.stringify(data),
    });
    if (!response.ok) {
        const message = await response.json().catch(() => null);
        throw new Error(message?.message || 'Die Anfrage ist fehlgeschlagen.');
    }
    return response.status === 204 ? (undefined as T) : response.json();
}

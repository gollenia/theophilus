export async function shareRequest<T>(url: string, method = 'GET', data?: object): Promise<T> {
    const response = await fetch(url, {
        method,
        headers: {
            Accept: 'application/json',
            ...(data ? { 'Content-Type': 'application/json' } : {}),
            ...(method !== 'GET'
                ? { 'X-CSRF-TOKEN': document.querySelector<HTMLMetaElement>('meta[name="csrf-token"]')?.content ?? '' }
                : {}),
        },
        body: data ? JSON.stringify(data) : undefined,
    });
    if (!response.ok) throw new Error('Freigabeanfrage fehlgeschlagen');
    return response.json() as Promise<T>;
}

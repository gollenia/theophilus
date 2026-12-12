export class ShareRequestError extends Error {}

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
    if (!response.ok) {
        let message = response.status === 429 ? 'Zu viele Anfragen. Bitte versuche es später erneut.' : '';
        if (response.status === 422) {
            const result: unknown = await response.json().catch(() => null);
            if (
                result &&
                typeof result === 'object' &&
                'errors' in result &&
                result.errors &&
                typeof result.errors === 'object'
            ) {
                const first = Object.values(result.errors)
                    .flat()
                    .find((item) => typeof item === 'string');
                if (typeof first === 'string') message = first;
            }
        }
        throw new ShareRequestError(message);
    }
    return response.json() as Promise<T>;
}

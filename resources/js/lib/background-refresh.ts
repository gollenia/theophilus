// Only use for automatic refreshes that already have a poll or a scheduled retry.
export function backgroundRefresh(retry?: () => void) {
    function unavailable() {
        retry?.();
        return false;
    }

    return {
        onNetworkError: unavailable,
        onHttpException({ status, headers, data }: { status: number; headers: Record<string, string>; data: unknown }) {
            if ('x-inertia' in headers) return;
            const plainNotFound =
                status === 404 &&
                typeof data === 'string' &&
                headers['content-type']?.split(';')[0].trim() === 'text/plain';
            if (plainNotFound || [502, 503, 504].includes(status)) return unavailable();
        },
    };
}

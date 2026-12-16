import { useSyncExternalStore } from 'react';

const desktopQuery = '(min-width: 48rem)';

function subscribe(callback: () => void) {
    const query = window.matchMedia(desktopQuery);
    query.addEventListener('change', callback);
    return () => query.removeEventListener('change', callback);
}

export function useMobileSidebar(): boolean {
    return useSyncExternalStore(
        subscribe,
        () => !window.matchMedia(desktopQuery).matches,
        () => false,
    );
}

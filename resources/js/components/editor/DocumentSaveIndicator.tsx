import { CircleAlert, CloudOff } from 'lucide-react';
import { useSyncExternalStore } from 'react';
import { documentSaveIndicator } from './document-save-indicator';

function subscribeToNetwork(callback: () => void) {
    window.addEventListener('online', callback);
    window.addEventListener('offline', callback);
    return () => {
        window.removeEventListener('online', callback);
        window.removeEventListener('offline', callback);
    };
}

export function DocumentSaveIndicator({
    state,
    serverRequestFailed,
}: {
    state: 'saved' | 'saving' | 'error';
    serverRequestFailed: boolean;
}) {
    const online = useSyncExternalStore(
        subscribeToNetwork,
        () => navigator.onLine,
        () => true,
    );
    const indicator = documentSaveIndicator(state, online, serverRequestFailed);
    if (!indicator) return null;
    const { icon, label } = indicator;
    const Icon = icon === 'off' ? CloudOff : CircleAlert;

    return (
        <span
            role="status"
            aria-label={label}
            title={label}
            className="flex size-9 items-center justify-center text-muted-foreground"
        >
            <Icon aria-hidden="true" className="size-4" />
        </span>
    );
}

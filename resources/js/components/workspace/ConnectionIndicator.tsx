import { CloudOff } from 'lucide-react';
import { useSyncExternalStore } from 'react';

function subscribeToNetwork(callback: () => void) {
    window.addEventListener('online', callback);
    window.addEventListener('offline', callback);
    return () => {
        window.removeEventListener('online', callback);
        window.removeEventListener('offline', callback);
    };
}

export function useOnline() {
    return useSyncExternalStore(
        subscribeToNetwork,
        () => navigator.onLine,
        () => true,
    );
}

export function ConnectionIndicator({ disconnected }: { disconnected: boolean }) {
    const online = useOnline();
    if (online && !disconnected) return null;
    return <ConnectionIcon label={online ? 'Echtzeitverbindung unterbrochen' : 'Keine Verbindung'} />;
}

export function ConnectionIcon({ label, title = label }: { label: string; title?: string }) {
    return (
        <span
            role="status"
            aria-label={label}
            title={title}
            className="flex size-9 items-center justify-center text-muted-foreground"
        >
            <CloudOff aria-hidden="true" className="size-4" />
        </span>
    );
}

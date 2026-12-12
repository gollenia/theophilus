import { WifiOff } from 'lucide-react';
import { useEffect, useRef, useSyncExternalStore } from 'react';
import { documentConnectionMessage, documentConnectionReason } from '@/components/editor/document-connection';
import { Button } from '@/components/ui/button';
import { toast } from '@/components/ui/sonner';

function subscribeToNetwork(callback: () => void) {
    window.addEventListener('online', callback);
    window.addEventListener('offline', callback);
    return () => {
        window.removeEventListener('online', callback);
        window.removeEventListener('offline', callback);
    };
}

export function DocumentConnectionNotice({
    serverRequestFailed,
    canEdit,
    locallySaved,
    storageError,
    canRetry,
    retry,
}: {
    serverRequestFailed: boolean;
    canEdit: boolean;
    locallySaved: boolean;
    storageError: boolean;
    canRetry: boolean;
    retry: () => void;
}) {
    const online = useSyncExternalStore(
        subscribeToNetwork,
        () => navigator.onLine,
        () => true,
    );
    const reason = documentConnectionReason(online, serverRequestFailed);
    const previousReason = useRef(reason);
    useEffect(() => {
        const previous = previousReason.current;
        previousReason.current = reason;
        if (previous === reason) return;
        if (reason) {
            toast.warning(
                reason === 'offline' ? 'Netzwerkverbindung unterbrochen' : 'Verbindung zum Server fehlgeschlagen',
                { id: 'document-connection' },
            );
        } else if (previous === 'offline') {
            toast.info('Netzwerkverbindung wiederhergestellt', {
                id: 'document-connection',
                description: 'Der Speicherstatus wird weiterhin im Dokument angezeigt.',
            });
        } else if (previous === 'server') {
            toast.info('Der Server antwortet wieder', {
                id: 'document-connection',
                description: 'Bitte beachte den Speicherstatus im Dokument.',
            });
        }
    }, [reason]);
    if (!reason) return null;
    const { title, detail } = documentConnectionMessage({ reason, canEdit, locallySaved, storageError });
    return (
        <div
            role="status"
            className="mb-4 flex items-start gap-3 rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-100"
        >
            <WifiOff aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
            <div className="min-w-0 flex-1 space-y-1">
                <p className="font-medium">{title}</p>
                <p>{detail}</p>
                {canRetry && online && (
                    <Button type="button" size="sm" variant="outline" onClick={retry}>
                        Speichern erneut versuchen
                    </Button>
                )}
            </div>
        </div>
    );
}

import { useEffect, useRef, useSyncExternalStore } from 'react';
import { documentConnectionMessage, documentConnectionReason } from '@/components/editor/document-connection';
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
    const previousReason = useRef<typeof reason>(null);
    const retryRef = useRef(retry);
    retryRef.current = retry;
    useEffect(() => {
        const previous = previousReason.current;
        previousReason.current = reason;
        if (reason) {
            const { title, detail } = documentConnectionMessage({ reason, canEdit, locallySaved, storageError });
            toast.warning(title, {
                id: 'document-connection',
                description: detail,
                duration: Number.POSITIVE_INFINITY,
                action:
                    canRetry && online ? { label: 'Erneut versuchen', onClick: () => retryRef.current() } : undefined,
            });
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
    }, [reason, canEdit, locallySaved, storageError, canRetry, online]);
    useEffect(
        () => () => {
            toast.dismiss('document-connection');
        },
        [],
    );
    return null;
}

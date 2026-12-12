import { useEffect, useRef } from 'react';
import { toast } from '@/components/ui/sonner';

export function DocumentSaveFeedback({
    status,
    storageError,
    serverRequestFailed,
    canRetry,
    retry,
}: {
    status: string;
    storageError: boolean;
    serverRequestFailed: boolean;
    canRetry: boolean;
    retry: () => void;
}) {
    const retryRef = useRef(retry);
    retryRef.current = retry;

    useEffect(() => {
        const isError =
            status.includes('fehlgeschlagen') ||
            status.includes('anderswo geändert') ||
            status.includes('unterbrochen');
        if (!isError || serverRequestFailed) {
            toast.dismiss('document-save-error');
            return;
        }
        toast.error(status, {
            id: 'document-save-error',
            duration: Number.POSITIVE_INFINITY,
            action: canRetry ? { label: 'Erneut versuchen', onClick: () => retryRef.current() } : undefined,
        });
    }, [status, serverRequestFailed, canRetry]);

    useEffect(() => {
        if (storageError) {
            toast.error('Die lokale Sicherung ist nicht verfügbar.', {
                id: 'document-draft-storage-error',
                description: 'Ungespeicherte Änderungen können beim Schließen verloren gehen.',
                duration: Number.POSITIVE_INFINITY,
            });
        } else {
            toast.dismiss('document-draft-storage-error');
        }
    }, [storageError]);

    useEffect(
        () => () => {
            toast.dismiss('document-save-error');
            toast.dismiss('document-draft-storage-error');
        },
        [],
    );
    return null;
}

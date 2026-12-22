import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from '@/components/ui/sonner';

import { type DocumentSaveIssue, documentSaveNotice } from './document-connection';

export function DocumentSaveFeedback({
    issue,
    storageError,
    serverRequestFailed,
    canRetry,
    retry,
}: {
    issue: DocumentSaveIssue | null;
    storageError: boolean;
    serverRequestFailed: boolean;
    canRetry: boolean;
    retry: () => void;
}) {
    const { t: tEditor } = useTranslation('editor');

    const retryRef = useRef(retry);
    retryRef.current = retry;

    useEffect(() => {
        const notice = documentSaveNotice(issue, serverRequestFailed, canRetry);
        if (!notice) {
            toast.dismiss('document-save-error');
            return;
        }
        toast.error(tEditor(notice.message), {
            id: 'document-save-error',
            duration: Number.POSITIVE_INFINITY,
            action: notice.retry ? { label: tEditor('tryAgain'), onClick: () => retryRef.current() } : undefined,
        });
    }, [issue, serverRequestFailed, canRetry, tEditor]);

    useEffect(() => {
        if (storageError) {
            toast.error(tEditor('localBackupIsUnavailable'), {
                id: 'document-draft-storage-error',
                description: tEditor('unsavedChangesWarning'),
                duration: Number.POSITIVE_INFINITY,
            });
        } else {
            toast.dismiss('document-draft-storage-error');
        }
    }, [storageError, tEditor]);

    useEffect(
        () => () => {
            toast.dismiss('document-save-error');
            toast.dismiss('document-draft-storage-error');
        },
        [],
    );
    return null;
}

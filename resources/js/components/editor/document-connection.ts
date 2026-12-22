export type DocumentSaveIssue = 'remote-change' | 'version-conflict' | 'save-failed';

const saveMessages = {
    'remote-change': 'remoteConflict',
    'version-conflict': 'versionConflict',
    'save-failed': 'saveFailedPending',
} as const satisfies Record<DocumentSaveIssue, string>;

export function documentSaveNotice(issue: DocumentSaveIssue | null, serverRequestFailed: boolean, canRetry: boolean) {
    // Connection loss has its own persistent notice.
    if (!issue || serverRequestFailed) return null;
    return { message: saveMessages[issue], retry: issue === 'save-failed' && canRetry };
}

export type DocumentConnectionReason = 'offline' | 'server' | null;

export function documentConnectionReason(online: boolean, serverRequestFailed: boolean): DocumentConnectionReason {
    if (!online) return 'offline';
    return serverRequestFailed ? 'server' : null;
}

export function shouldRetryDocumentSave(stopped: boolean, conflict: boolean, hasPendingChanges: boolean): boolean {
    return stopped && !conflict && hasPendingChanges;
}

export function documentConnectionMessage({
    reason,
    canEdit,
    locallySaved,
    storageError,
}: {
    reason: Exclude<DocumentConnectionReason, null>;
    canEdit: boolean;
    locallySaved: boolean;
    storageError: boolean;
}) {
    const title = reason === 'offline' ? 'noNetwork' : 'serverConnectionFailed';
    if (!canEdit)
        return {
            title,
            detail: 'offlineReadOnly',
        } as const;
    if (storageError)
        return {
            title,
            detail: 'offlineBackupFailed',
        } as const;
    if (locallySaved) return { title, detail: 'offlineBackedUp' } as const;
    return { title, detail: 'offlineTemporary' } as const;
}

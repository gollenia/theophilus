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
    const title = reason === 'offline' ? 'Keine Netzwerkverbindung' : 'Verbindung zum Server fehlgeschlagen';
    if (!canEdit)
        return {
            title,
            detail: 'Aktuelle Inhalte können erst wieder geladen werden, wenn die Verbindung funktioniert.',
        };
    if (storageError)
        return {
            title,
            detail: 'Die lokale Sicherung ist nicht verfügbar. Ungespeicherte Änderungen können beim Schließen verloren gehen.',
        };
    if (locallySaved)
        return { title, detail: 'Deine ungespeicherten Änderungen sind lokal in diesem Browser gesichert.' };
    return { title, detail: 'Änderungen werden, soweit möglich, lokal in diesem Browser zwischengespeichert.' };
}

export function documentSaveIndicator(
    state: 'saved' | 'saving' | 'error',
    online: boolean,
    serverRequestFailed: boolean,
    disconnected = false,
    refreshFailed = false,
) {
    if (!online) return { icon: 'off', label: 'Keine Verbindung' } as const;
    if (serverRequestFailed) return { icon: 'off', label: 'Verbindung zum Server fehlgeschlagen' } as const;
    if (state === 'error') return { icon: 'error', label: 'Speichern fehlgeschlagen' } as const;
    if (disconnected) return { icon: 'off', label: 'Echtzeitverbindung unterbrochen' } as const;
    if (refreshFailed) return { icon: 'off', label: 'Aktualisierung fehlgeschlagen' } as const;
    return null;
}

export function documentSaveIndicator(
    state: 'saved' | 'saving' | 'error',
    online: boolean,
    serverRequestFailed: boolean,
) {
    if (!online) return { icon: 'off', label: 'Keine Verbindung' } as const;
    if (serverRequestFailed) return { icon: 'off', label: 'Verbindung zum Server fehlgeschlagen' } as const;
    if (state === 'error') return { icon: 'off', label: 'Speichern fehlgeschlagen' } as const;
    if (state === 'saving') return { icon: 'sync', label: 'Wird gespeichert' } as const;
    return { icon: 'check', label: 'In der Cloud gespeichert' } as const;
}

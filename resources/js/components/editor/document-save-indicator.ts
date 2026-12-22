export function documentSaveIndicator(
    state: 'saved' | 'saving' | 'error',
    online: boolean,
    serverRequestFailed: boolean,
    disconnected = false,
    refreshFailed = false,
) {
    if (!online) return { icon: 'off', label: 'offline' } as const;
    if (serverRequestFailed) return { icon: 'off', label: 'serverConnectionFailed' } as const;
    if (state === 'error') return { icon: 'error', label: 'saveFailed' } as const;
    if (disconnected) return { icon: 'off', label: 'realTimeConnectionInterrupted' } as const;
    if (refreshFailed) return { icon: 'off', label: 'refreshFailed' } as const;
    return null;
}

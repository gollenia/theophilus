export const defaultSidebarWidth = 288;
export const minSidebarWidth = 224;
export const maxSidebarWidth = 560;
const storageKey = 'workspace-sidebar-width';

export function clampSidebarWidth(width: number): number {
    return Math.max(minSidebarWidth, Math.min(maxSidebarWidth, Math.round(width)));
}

export function readSidebarWidth(storage: Pick<Storage, 'getItem'>): number {
    try {
        const stored = storage.getItem(storageKey);
        if (stored === null || stored.trim() === '') return defaultSidebarWidth;
        const width = Number(stored);
        return Number.isFinite(width) ? clampSidebarWidth(width) : defaultSidebarWidth;
    } catch {
        return defaultSidebarWidth;
    }
}

export function writeSidebarWidth(storage: Pick<Storage, 'setItem'>, width: number): void {
    try {
        storage.setItem(storageKey, String(clampSidebarWidth(width)));
    } catch {
        // The sidebar remains usable when browser storage is unavailable.
    }
}

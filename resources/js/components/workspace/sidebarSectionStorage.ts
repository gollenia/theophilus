export type SidebarSectionKey =
    | 'workspaces'
    | 'favorites'
    | 'documents'
    | 'extras'
    | 'shared'
    | 'appointments'
    | 'calendars';

function storageKey(section: SidebarSectionKey): string {
    return `sidebar-section:${section}`;
}

export function readSidebarSectionOpen(storage: Pick<Storage, 'getItem'>, section: SidebarSectionKey): boolean {
    try {
        return storage.getItem(storageKey(section)) !== 'closed';
    } catch {
        return true;
    }
}

export function writeSidebarSectionOpen(
    storage: Pick<Storage, 'setItem'>,
    section: SidebarSectionKey,
    open: boolean,
): void {
    try {
        storage.setItem(storageKey(section), open ? 'open' : 'closed');
    } catch {
        // The current sidebar remains usable when browser storage is unavailable.
    }
}

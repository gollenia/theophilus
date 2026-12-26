export type SidebarSectionKey =
    | 'workspaces'
    | 'favorites'
    | 'documents'
    | 'extras'
    | 'media'
    | 'files'
    | 'catalogs'
    | 'shared'
    | 'appointments'
    | 'calendars';

function storageKey(section: SidebarSectionKey): string {
    return `sidebar-section:${section}`;
}

export function sidebarSectionDefault(section: SidebarSectionKey): boolean {
    return section !== 'media' && section !== 'files' && section !== 'catalogs';
}

export function readSidebarSectionOpen(storage: Pick<Storage, 'getItem'>, section: SidebarSectionKey): boolean {
    try {
        const value = storage.getItem(storageKey(section));
        if (value === 'open' || value === 'closed') return value === 'open';
    } catch {
        // Fall back to the section default when storage is blocked.
    }
    return sidebarSectionDefault(section);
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

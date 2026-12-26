import { useState } from 'react';
import {
    readSidebarSectionOpen,
    type SidebarSectionKey,
    sidebarSectionDefault,
    writeSidebarSectionOpen,
} from './sidebarSectionStorage';

export function useSidebarSection(sectionKey: SidebarSectionKey) {
    const [open, setOpen] = useState(() => {
        try {
            return readSidebarSectionOpen(window.localStorage, sectionKey);
        } catch {
            return sidebarSectionDefault(sectionKey);
        }
    });

    function handleOpenChange(nextOpen: boolean) {
        setOpen(nextOpen);
        try {
            writeSidebarSectionOpen(window.localStorage, sectionKey, nextOpen);
        } catch {
            // Accessing localStorage itself can be blocked by the browser.
        }
    }

    return [open, handleOpenChange] as const;
}

import { useSyncExternalStore } from 'react';
import { FloatingTextToolbar } from './floating-text-toolbar';
import { MobileEditorToolbar } from './mobile-editor-toolbar';

const touchQuery = '(pointer: coarse)';

function subscribe(notify: () => void) {
    const media = window.matchMedia(touchQuery);
    media.addEventListener('change', notify);
    return () => media.removeEventListener('change', notify);
}

export function EditorToolbar() {
    const touch = useSyncExternalStore(
        subscribe,
        () => window.matchMedia(touchQuery).matches,
        () => false,
    );
    return touch ? <MobileEditorToolbar /> : <FloatingTextToolbar />;
}

import { useSyncExternalStore } from 'react';

let cachedModifier: '⌘' | 'Strg' | undefined;

function getModifier(): '⌘' | 'Strg' {
    if (cachedModifier === undefined) {
        cachedModifier = /Mac|iPhone|iPad|iPod/i.test(navigator.platform || navigator.userAgent) ? '⌘' : 'Strg';
    }
    return cachedModifier;
}

function subscribe(): () => void {
    return () => {};
}

export function useShortcutModifier(): '⌘' | 'Strg' {
    return useSyncExternalStore(subscribe, getModifier, () => 'Strg');
}

import { createContext, useContext } from 'react';

export const SettingsDialogContext = createContext<{ refresh: () => void } | null>(null);

export function useSettingsDialog() {
    return useContext(SettingsDialogContext);
}

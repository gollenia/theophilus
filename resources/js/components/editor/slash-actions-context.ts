import { createContext } from 'react';

export const SlashActions = createContext<{
    canSearchPages: boolean;
    openReference: (linkSelection?: boolean) => void;
    openLink: () => void;
    openImage: () => void;
    openFile: () => void;
    openAudio: () => void;
    openBible: () => void;
}>({
    canSearchPages: false,
    openReference: () => {},
    openLink: () => {},
    openImage: () => {},
    openFile: () => {},
    openAudio: () => {},
    openBible: () => {},
});

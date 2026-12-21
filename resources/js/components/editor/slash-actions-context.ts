import { createContext } from 'react';

export const SlashActions = createContext<{
    ideas?: boolean;
    openTag?: () => void;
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

export type DocumentFont = 'normal' | 'serif' | 'mono';

export const documentFontClasses: Record<DocumentFont, string> = {
    normal: '',
    serif: 'document-font-serif',
    mono: 'document-font-mono',
};

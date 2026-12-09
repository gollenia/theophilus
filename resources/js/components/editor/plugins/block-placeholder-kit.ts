import { KEYS } from 'platejs';
import { BlockPlaceholderPlugin } from 'platejs/react';

export const BlockPlaceholderKit = [
    BlockPlaceholderPlugin.configure({
        options: {
            className:
                'before:pointer-events-none before:absolute before:text-muted-foreground/80 before:content-[attr(placeholder)]',
            placeholders: {
                [KEYS.p]: 'Schreibe etwas oder drücke /, um Blöcke einzufügen.',
                [KEYS.h1]: 'Überschrift 1',
                [KEYS.h2]: 'Überschrift 2',
                [KEYS.h3]: 'Überschrift 3',
                [KEYS.h4]: 'Überschrift 4',
                [KEYS.h5]: 'Überschrift 5',
                [KEYS.h6]: 'Überschrift 6',
                [KEYS.blockquote]: 'Zitat',
                [KEYS.toggle]: 'Aufklappblock',
            },
            query: ({ path }) => path.length === 1,
        },
    }),
];

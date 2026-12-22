import type { TFunction } from 'i18next';
import { KEYS } from 'platejs';
import { BlockPlaceholderPlugin } from 'platejs/react';

export function blockPlaceholders(t: TFunction<'editor'>) {
    return {
        [KEYS.p]: t('startWritingOrPressToInsert'),
        [KEYS.h1]: t('heading1'),
        [KEYS.h2]: t('heading2'),
        [KEYS.h3]: t('heading3'),
        [KEYS.h4]: t('heading4'),
        [KEYS.h5]: t('heading5'),
        [KEYS.h6]: t('heading6'),
        [KEYS.blockquote]: t('quote'),
        [KEYS.toggle]: t('toggle'),
    };
}
export { BlockPlaceholderPlugin };
export const BlockPlaceholderKit = [
    BlockPlaceholderPlugin.configure({
        options: {
            className:
                'before:pointer-events-none before:absolute before:text-muted-foreground/80 before:content-[attr(placeholder)]',
            placeholders: {},
            query: ({ path }) => path.length === 1,
        },
    }),
];

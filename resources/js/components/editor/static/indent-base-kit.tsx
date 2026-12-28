import { BaseIndentPlugin } from '@platejs/indent';
import { KEYS } from 'platejs';

export const BaseIndentKit = [
    BaseIndentPlugin.configure({
        inject: {
            targetPlugins: [
                ...KEYS.heading,
                KEYS.p,
                KEYS.blockquote,
                KEYS.codeBlock,
                KEYS.toggle,
                'mermaid',
                'outline',
                'interactive',
                'chart',
                'file',
            ],
        },
        options: {
            offset: 24,
        },
    }),
];

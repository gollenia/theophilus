'use client';

import { IndentPlugin } from '@platejs/indent/react';
import { KEYS } from 'platejs';

export const IndentKit = [
    IndentPlugin.configure({
        inject: {
            targetPlugins: [
                ...KEYS.heading,
                KEYS.p,
                KEYS.blockquote,
                KEYS.codeBlock,
                KEYS.toggle,
                KEYS.img,
                KEYS.table,
                KEYS.columnGroup,
                KEYS.callout,
                KEYS.mediaEmbed,
                KEYS.equation,
                KEYS.toc,
                KEYS.excalidraw,
                'block_embed',
                'project_block',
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

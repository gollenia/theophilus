'use client';

import {
    BoldPlugin,
    CodePlugin,
    HighlightPlugin,
    ItalicPlugin,
    KbdPlugin,
    StrikethroughPlugin,
    SubscriptPlugin,
    SuperscriptPlugin,
    UnderlinePlugin,
} from '@platejs/basic-nodes/react';
import { TextMarkerPlugin } from '@/components/editor/text-marker';
import { TextTagPlugin } from '@/components/editor/text-tag';
import { CodeLeaf } from '@/components/ui/code-node';
import { HighlightLeaf } from '@/components/ui/highlight-node';
import { KbdLeaf } from '@/components/ui/kbd-node';
import { basicMarkInputRules } from './basicMarkInputRules';

export const BasicMarksKit = [
    TextMarkerPlugin,
    TextTagPlugin,
    BoldPlugin.configure({
        inputRules: basicMarkInputRules.bold,
    }),
    ItalicPlugin.configure({
        inputRules: basicMarkInputRules.italic,
    }),
    UnderlinePlugin.configure({
        inputRules: basicMarkInputRules.underline,
    }),
    CodePlugin.configure({
        inputRules: basicMarkInputRules.code,
        node: { component: CodeLeaf },
        shortcuts: { toggle: { keys: 'mod+e' } },
    }),
    StrikethroughPlugin.configure({
        inputRules: basicMarkInputRules.strikethrough,
        shortcuts: { toggle: { keys: 'mod+shift+x' } },
    }),
    SubscriptPlugin.configure({
        inputRules: basicMarkInputRules.subscript,
        shortcuts: { toggle: { keys: 'mod+comma' } },
    }),
    SuperscriptPlugin.configure({
        inputRules: basicMarkInputRules.superscript,
        shortcuts: { toggle: { keys: 'mod+period' } },
    }),
    HighlightPlugin.configure({
        inputRules: basicMarkInputRules.highlight,
        node: { component: HighlightLeaf },
        shortcuts: { toggle: { keys: 'mod+shift+h' } },
    }),
    KbdPlugin.withComponent(KbdLeaf),
];

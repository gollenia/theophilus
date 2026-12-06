import {
    BaseBoldPlugin,
    BaseCodePlugin,
    BaseHighlightPlugin,
    BaseItalicPlugin,
    BaseKbdPlugin,
    BaseStrikethroughPlugin,
    BaseSubscriptPlugin,
    BaseSuperscriptPlugin,
    BaseUnderlinePlugin,
} from '@platejs/basic-nodes';

import { CodeLeafStatic } from '@/components/editor/static/code-node-static';
import { HighlightLeafStatic } from '@/components/editor/static/highlight-node-static';
import { KbdLeafStatic } from '@/components/editor/static/kbd-node-static';
import { BaseTextMarkerPlugin } from '@/components/editor/text-marker';

export const BaseBasicMarksKit = [
    BaseTextMarkerPlugin,
    BaseBoldPlugin,
    BaseItalicPlugin,
    BaseUnderlinePlugin,
    BaseCodePlugin.withComponent(CodeLeafStatic),
    BaseStrikethroughPlugin,
    BaseSubscriptPlugin,
    BaseSuperscriptPlugin,
    BaseHighlightPlugin.withComponent(HighlightLeafStatic),
    BaseKbdPlugin.withComponent(KbdLeafStatic),
];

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
import { BaseTextTagPlugin } from '@/components/editor/text-tag';
import { StaticLabelPlugin } from '@/components/tags/EditorTags';

export const BaseBasicMarksKit = [
    StaticLabelPlugin,
    BaseTextMarkerPlugin,
    BaseTextTagPlugin,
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

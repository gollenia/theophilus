import {
    BoldRules,
    CodeRules,
    HighlightRules,
    ItalicRules,
    MarkComboRules,
    StrikethroughRules,
    SubscriptRules,
    SuperscriptRules,
    UnderlineRules,
} from '@platejs/basic-nodes';
import type { SlateEditor } from 'platejs';

const outsideInlineCode = ({ editor }: { editor: SlateEditor }): boolean => !editor.api.marks()?.code;

export const basicMarkInputRules = {
    code: [CodeRules.markdown({ enabled: outsideInlineCode })],
    bold: [
        BoldRules.markdown({ variant: '*', enabled: outsideInlineCode }),
        BoldRules.markdown({ variant: '_', enabled: outsideInlineCode }),
        MarkComboRules.markdown({ variant: 'boldItalic', enabled: outsideInlineCode }),
        MarkComboRules.markdown({ variant: 'boldUnderline', enabled: outsideInlineCode }),
        MarkComboRules.markdown({ variant: 'boldItalicUnderline', enabled: outsideInlineCode }),
        MarkComboRules.markdown({ variant: 'italicUnderline', enabled: outsideInlineCode }),
    ],
    italic: [
        ItalicRules.markdown({ variant: '*', enabled: outsideInlineCode }),
        ItalicRules.markdown({ variant: '_', enabled: outsideInlineCode }),
    ],
    underline: [UnderlineRules.markdown({ enabled: outsideInlineCode })],
    strikethrough: [StrikethroughRules.markdown({ enabled: outsideInlineCode })],
    subscript: [SubscriptRules.markdown({ enabled: outsideInlineCode })],
    superscript: [SuperscriptRules.markdown({ enabled: outsideInlineCode })],
    highlight: [
        HighlightRules.markdown({ variant: '==', enabled: outsideInlineCode }),
        HighlightRules.markdown({ variant: '≡', enabled: outsideInlineCode }),
    ],
};

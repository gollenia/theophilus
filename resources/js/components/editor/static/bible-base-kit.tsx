import { createSlatePlugin } from 'platejs';
import { SlateElement, type SlateElementProps } from 'platejs/static';
import { BibleReferencePopover, type Reference } from '@/components/editor/plugins/bible-kit';

function BibleElementStatic(props: SlateElementProps<Reference>) {
    return (
        <SlateElement {...props} as="span">
            <BibleReferencePopover reference={props.element} />
            {props.children}
        </SlateElement>
    );
}

export const BaseBibleKit = [
    createSlatePlugin({
        key: 'bible_reference',
        node: { isElement: true, isInline: true, isVoid: true },
    }).withComponent(BibleElementStatic),
];

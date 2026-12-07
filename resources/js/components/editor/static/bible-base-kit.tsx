import { createSlatePlugin } from 'platejs';
import { SlateElement, type SlateElementProps } from 'platejs/static';
import { BibleText } from '@/components/editor/bible-text';
import { BibleReferencePopover, type BibleTextReference, type Reference } from '@/components/editor/plugins/bible-kit';

function BibleElementStatic(props: SlateElementProps<Reference>) {
    return (
        <SlateElement {...props} as="span">
            <BibleReferencePopover reference={props.element} />
            {props.children}
        </SlateElement>
    );
}

function BibleTextStatic(props: SlateElementProps<BibleTextReference>) {
    return (
        <SlateElement {...props}>
            <div contentEditable={false}>
                <BibleText reference={props.element} verses={props.element.verses ?? []} />
            </div>
            {props.children}
        </SlateElement>
    );
}

export const BaseBibleKit = [
    createSlatePlugin({
        key: 'bible_reference',
        node: { isElement: true, isInline: true, isVoid: true },
    }).withComponent(BibleElementStatic),
    createSlatePlugin({
        key: 'bible_text',
        node: { isElement: true, isVoid: true },
    }).withComponent(BibleTextStatic),
];

import { createSlatePlugin } from 'platejs';
import { SlateElement, type SlateElementProps } from 'platejs/static';
import { OutlinePreview } from '@/components/editor/outline/preview';

function OutlineStatic(props: SlateElementProps) {
    return (
        <SlateElement {...props} className="my-3">
            <OutlinePreview element={props.element} />
            {props.children}
        </SlateElement>
    );
}

export const BaseOutlineKit = [
    createSlatePlugin({ key: 'outline', node: { isElement: true, isVoid: true } }).withComponent(OutlineStatic),
];

import { createSlatePlugin } from 'platejs';
import { SlateElement, type SlateElementProps } from 'platejs/static';
import { PropertyBlockContent } from '@/components/editor/property-block';

function PropertyBlockStatic(props: SlateElementProps) {
    return (
        <SlateElement {...props} className="my-3">
            <PropertyBlockContent element={props.element} />
            {props.children}
        </SlateElement>
    );
}

export const BasePropertyBlockKit = [
    createSlatePlugin({ key: 'property_block', node: { isElement: true, isVoid: true } }).withComponent(
        PropertyBlockStatic,
    ),
];

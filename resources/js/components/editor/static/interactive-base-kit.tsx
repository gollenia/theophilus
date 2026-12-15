import { createSlatePlugin } from 'platejs';
import { SlateElement, type SlateElementProps } from 'platejs/static';
import { InteractivePreview } from '@/components/editor/interactive-preview';

function InteractiveStatic(props: SlateElementProps) {
    return (
        <SlateElement {...props} className="my-3">
            <div contentEditable={false}>
                <InteractivePreview spec={props.element.spec} schemaVersion={props.element.schemaVersion} />
            </div>
            {props.children}
        </SlateElement>
    );
}

export const BaseInteractiveKit = [
    createSlatePlugin({ key: 'interactive', node: { isElement: true, isVoid: true } }).withComponent(InteractiveStatic),
];

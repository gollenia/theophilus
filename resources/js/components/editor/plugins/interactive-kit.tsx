import { createPlatePlugin, PlateElement, type PlateElementProps } from 'platejs/react';
import { InteractivePreview } from '@/components/editor/interactive-preview';

function InteractiveBlock(props: PlateElementProps) {
    return (
        <PlateElement {...props} className="my-3">
            <div contentEditable={false}>
                <InteractivePreview spec={props.element.spec} schemaVersion={props.element.schemaVersion} />
            </div>
            {props.children}
        </PlateElement>
    );
}

export const InteractiveKit = [
    createPlatePlugin({ key: 'interactive', node: { isElement: true, isVoid: true } }).withComponent(InteractiveBlock),
];

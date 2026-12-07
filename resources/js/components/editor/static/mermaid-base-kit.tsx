import { createSlatePlugin } from 'platejs';
import { SlateElement, type SlateElementProps } from 'platejs/static';
import { MermaidPreview } from '@/components/editor/mermaid-preview';

function MermaidStatic(props: SlateElementProps) {
    const source = typeof props.element.source === 'string' ? props.element.source : '';
    return (
        <SlateElement {...props} className="my-3">
            <MermaidPreview source={source} look={props.element.look} theme={props.element.theme} />
            {props.children}
        </SlateElement>
    );
}

export const BaseMermaidKit = [
    createSlatePlugin({ key: 'mermaid', node: { isElement: true, isVoid: true } }).withComponent(MermaidStatic),
];

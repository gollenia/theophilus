import { BaseFootnoteDefinitionPlugin, BaseFootnoteReferencePlugin } from '@platejs/footnote';
import { SlateElement, type SlateElementProps } from 'platejs/static';

function FootnoteReference(props: SlateElementProps) {
    const identifier = String(props.element.identifier ?? '');

    return (
        <SlateElement {...props} as="sup" className="text-primary">
            [{identifier}]{props.children}
        </SlateElement>
    );
}

function FootnoteDefinition(props: SlateElementProps) {
    const identifier = String(props.element.identifier ?? '');

    return (
        <SlateElement {...props} className="my-2 flex gap-2 text-sm">
            <span className="text-primary">[{identifier}]</span>
            <div className="min-w-0 flex-1">{props.children}</div>
        </SlateElement>
    );
}

export const BaseFootnoteKit = [
    BaseFootnoteReferencePlugin.withComponent(FootnoteReference),
    BaseFootnoteDefinitionPlugin.withComponent(FootnoteDefinition),
];

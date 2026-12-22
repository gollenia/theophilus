import { FootnoteDefinitionPlugin, FootnoteReferencePlugin } from '@platejs/footnote/react';
import { PlateElement, type PlateElementProps } from 'platejs/react';
import { useTranslation } from 'react-i18next';

function FootnoteReference(props: PlateElementProps) {
    const { t: tEditor } = useTranslation('editor');

    const identifier = String(props.element.identifier ?? '');

    return (
        <PlateElement {...props} as="sup">
            <button
                type="button"
                contentEditable={false}
                className="text-primary hover:underline"
                aria-label={tEditor('footnoteJump', { id: identifier })}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() =>
                    props.editor.getTransforms(FootnoteReferencePlugin).footnote.focusDefinition({ identifier })
                }
            >
                [{identifier}]
            </button>
            {props.children}
        </PlateElement>
    );
}

function FootnoteDefinition(props: PlateElementProps) {
    const { t: tEditor } = useTranslation('editor');

    const identifier = String(props.element.identifier ?? '');

    return (
        <PlateElement {...props} className="my-2 flex gap-2 text-sm">
            <button
                type="button"
                contentEditable={false}
                className="self-start text-primary hover:underline"
                aria-label={tEditor('footnoteBack', { id: identifier })}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() =>
                    props.editor.getTransforms(FootnoteReferencePlugin).footnote.focusReference({ identifier })
                }
            >
                [{identifier}]
            </button>
            <div className="min-w-0 flex-1">{props.children}</div>
        </PlateElement>
    );
}

export const FootnoteKit = [
    FootnoteReferencePlugin.configure({ options: { triggerQuery: () => false } }).withComponent(FootnoteReference),
    FootnoteDefinitionPlugin.withComponent(FootnoteDefinition),
];

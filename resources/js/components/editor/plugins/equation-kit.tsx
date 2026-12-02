import { MathRules } from '@platejs/math';
import { EquationPlugin, useEquationElement } from '@platejs/math/react';
import 'katex/contrib/mhchem';
import type { TElement, TEquationElement } from 'platejs';
import { PlateElement, type PlateEditor, type PlateElementProps } from 'platejs/react';
import { createContext, useContext, useRef } from 'react';

export const EquationContext = createContext<(editor: PlateEditor, element: TElement) => void>(() => {});

function EquationElement(props: PlateElementProps<TEquationElement>) {
    const selectEquation = useContext(EquationContext);
    const expression = String(props.element.texExpression ?? '');
    const katexRef = useRef<HTMLDivElement>(null);
    useEquationElement({ element: props.element, katexRef, options: { displayMode: true, throwOnError: false, trust: false } });

    function select() {
        const path = props.editor.api.findPath(props.element);
        if (path) props.editor.tf.select(path);
        selectEquation(props.editor, props.element);
    }

    return (
        <PlateElement {...props} className="my-3">
            <div contentEditable={false} role="button" tabIndex={0} aria-label="Formel im Inspektor bearbeiten" className="cursor-pointer rounded-md hover:bg-muted/50 focus-visible:outline-2 focus-visible:outline-ring" onMouseDown={(event) => event.preventDefault()} onClick={select} onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); select(); } }}>
                <div ref={katexRef} className="overflow-x-auto text-center" aria-label="Formelvorschau" />
                {!expression && <p className="p-3 text-sm text-muted-foreground">Formel im Inspektor eingeben.</p>}
            </div>
            {props.children}
        </PlateElement>
    );
}

export const EquationKit = [EquationPlugin.configure({ inputRules: [MathRules.markdown({ on: 'break', variant: '$$' })], node: { component: EquationElement } })];

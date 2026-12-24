import { MathRules } from '@platejs/math';
import { EquationPlugin, InlineEquationPlugin, useEquationElement } from '@platejs/math/react';
import katex from 'katex';
import { useTranslation } from 'react-i18next';
import 'katex/contrib/mhchem';
import type { TEquationElement } from 'platejs';
import { PlateElement, type PlateElementProps, useReadOnly } from 'platejs/react';
import { useContext, useEffect, useRef } from 'react';

import { SourceContext } from '../source-context';

function EquationElement(props: PlateElementProps<TEquationElement>) {
    const { t: tEditor } = useTranslation('editor');

    const readOnly = useReadOnly();
    const selectEquation = useContext(SourceContext);
    const expression = String(props.element.texExpression ?? '');
    const katexRef = useRef<HTMLDivElement>(null);
    useEquationElement({
        element: props.element,
        katexRef,
        options: { displayMode: true, throwOnError: false, trust: false },
    });

    function select() {
        const path = props.editor.api.findPath(props.element);
        if (path) props.editor.tf.select(path);
        selectEquation(props.editor, props.element);
    }

    return (
        <PlateElement {...props} className="my-3">
            <div contentEditable={false} className="relative rounded-md hover:bg-muted/50">
                {!readOnly && (
                    <button
                        type="button"
                        aria-label={tEditor('editEquation')}
                        className="absolute inset-0 w-full cursor-pointer rounded-md focus-visible:outline-2 focus-visible:outline-ring"
                        onMouseDown={(event) => event.preventDefault()}
                        onClick={select}
                    />
                )}
                <div ref={katexRef} className="pointer-events-none overflow-x-auto text-center" />
                {!readOnly && !expression && (
                    <p className="pointer-events-none p-3 text-sm text-muted-foreground">{tEditor('enterEquation')}</p>
                )}
            </div>
            {props.children}
        </PlateElement>
    );
}

function InlineEquationElement(props: PlateElementProps<TEquationElement>) {
    const { t: tEditor } = useTranslation('editor');

    const readOnly = useReadOnly();
    const selectEquation = useContext(SourceContext);
    const expression = String(props.element.texExpression ?? '');
    const katexRef = useRef<HTMLSpanElement>(null);
    useEffect(() => {
        if (katexRef.current) katex.render(expression, katexRef.current, { throwOnError: false, trust: false });
    }, [expression]);

    return (
        <PlateElement {...props} as="span">
            <span contentEditable={false} className="relative inline-block rounded-sm hover:bg-muted/50">
                {!readOnly && (
                    <button
                        type="button"
                        aria-label={tEditor('editEquation')}
                        className="absolute inset-0 w-full cursor-pointer"
                        onMouseDown={(event) => event.preventDefault()}
                        onClick={() => {
                            const path = props.editor.api.findPath(props.element);
                            if (path) props.editor.tf.select(path);
                            selectEquation(props.editor, props.element);
                        }}
                    />
                )}
                {!readOnly && !expression && <span className="px-1 text-muted-foreground">∑</span>}
                <span ref={katexRef} className="pointer-events-none" />
            </span>
            {props.children}
        </PlateElement>
    );
}

export const EquationKit = [
    EquationPlugin.configure({
        inputRules: [MathRules.markdown({ on: 'break', variant: '$$' })],
        node: { component: EquationElement },
    }),
    InlineEquationPlugin.withComponent(InlineEquationElement),
];

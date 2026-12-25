import { MathRules } from '@platejs/math';
import { EquationPlugin, InlineEquationPlugin, useEquationElement } from '@platejs/math/react';
import katex from 'katex';
import { Pencil } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { BlockEditToolbar } from '../block-edit-toolbar';
import { equationExpression } from '../equation-mode';
import 'katex/contrib/mhchem';
import type { TEquationElement } from 'platejs';
import { PlateElement, type PlateElementProps, useReadOnly } from 'platejs/react';
import { useContext, useEffect, useRef } from 'react';

import { SourceContext } from '../source-context';

function EquationPencil({ target, className }: { target: PlateElementProps<TEquationElement>; className: string }) {
    const { t } = useTranslation('editor');
    const edit = useContext(SourceContext);
    const { editor, element } = target;
    return (
        <Button
            type="button"
            size="icon-sm"
            variant="ghost"
            aria-label={t('editEquation')}
            title={t('editEquation')}
            className={className}
            onMouseDown={(event) => event.preventDefault()}
            onClick={(event) => {
                event.stopPropagation();
                const path = editor.api.findPath(element);
                if (!path) return;
                editor.tf.select(path);
                edit(editor, element);
            }}
        >
            <Pencil />
        </Button>
    );
}

function EquationElement(props: PlateElementProps<TEquationElement>) {
    const { t: tEditor } = useTranslation('editor');
    const readOnly = useReadOnly();
    const expression = equationExpression(props.element);
    const katexRef = useRef<HTMLDivElement>(null);
    useEquationElement({
        element: { ...props.element, texExpression: expression },
        katexRef,
        options: { displayMode: true, throwOnError: false, trust: false },
    });

    return (
        <PlateElement {...props} className="my-3">
            <BlockEditToolbar
                contentEditable={false}
                className="rounded-md hover:bg-muted/50"
                active={!expression}
                actionLabel={tEditor('equation')}
                actions={!readOnly && <EquationPencil target={props} className="size-7" />}
            >
                <div ref={katexRef} className="overflow-x-auto text-center" />
                {!readOnly && !expression && (
                    <p className="p-3 pr-12 text-sm text-muted-foreground">{tEditor('enterEquation')}</p>
                )}
            </BlockEditToolbar>
            {props.children}
        </PlateElement>
    );
}

function InlineEquationElement(props: PlateElementProps<TEquationElement>) {
    const readOnly = useReadOnly();
    const expression = equationExpression(props.element);
    const katexRef = useRef<HTMLSpanElement>(null);
    useEffect(() => {
        if (katexRef.current) katex.render(expression, katexRef.current, { throwOnError: false, trust: false });
    }, [expression]);

    return (
        <PlateElement {...props} as="span">
            <span contentEditable={false} className="inline-block rounded-sm hover:bg-muted/50">
                {!readOnly && !expression && <span className="px-1 text-muted-foreground">∑</span>}
                <span ref={katexRef} />
                {!readOnly && (
                    <EquationPencil
                        target={props}
                        className="ml-0.5 size-5 align-middle text-muted-foreground print:hidden [&_svg]:size-3"
                    />
                )}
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

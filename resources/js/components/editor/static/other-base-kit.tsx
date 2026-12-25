import { BaseCalloutPlugin } from '@platejs/callout';
import { BaseCodeBlockPlugin, BaseCodeLinePlugin, BaseCodeSyntaxPlugin } from '@platejs/code-block';
import { BaseColumnItemPlugin, BaseColumnPlugin } from '@platejs/layout';
import { BaseEquationPlugin, BaseInlineEquationPlugin } from '@platejs/math';
import { BaseMediaEmbedPlugin } from '@platejs/media';
import { BaseTocPlugin } from '@platejs/toc';
import katex from 'katex';
import { useTranslation } from 'react-i18next';
import { equationExpression } from '../equation-mode';
import 'katex/contrib/mhchem';
import { icons } from 'lucide-react';
import { NodeApi } from 'platejs';
import { SlateElement, type SlateElementProps, SlateLeaf, type SlateLeafProps } from 'platejs/static';
import { useEffect, useRef } from 'react';
import { resolveCalloutColor } from '@/components/editor/callout-colors';
import { youtubeVideoId } from '@/components/editor/youtube-url';

function Callout(props: SlateElementProps) {
    const color = resolveCalloutColor(props.element.backgroundColor);
    const icon = typeof props.element.icon === 'string' && props.element.icon ? props.element.icon : '💡';
    const Icon =
        props.element.iconType === 'lucide' && Object.hasOwn(icons, icon) ? icons[icon as keyof typeof icons] : null;
    return (
        <SlateElement
            {...props}
            className={`my-3 flex gap-3 rounded-lg p-4 ${color?.className ?? 'bg-muted'}`}
            style={{
                backgroundColor:
                    !color && typeof props.element.backgroundColor === 'string'
                        ? props.element.backgroundColor
                        : undefined,
            }}
        >
            <span aria-hidden="true">
                {Icon ? <Icon className="size-5" /> : props.element.iconType === 'lucide' ? '💡' : icon}
            </span>
            <div className="min-w-0 flex-1">{props.children}</div>
        </SlateElement>
    );
}
function Columns(props: SlateElementProps) {
    return (
        <SlateElement {...props} className="my-3 flex overflow-x-auto">
            {props.children}
        </SlateElement>
    );
}
function Column(props: SlateElementProps) {
    return (
        <SlateElement
            {...props}
            className="min-w-0 shrink-0 px-2"
            style={{ width: typeof props.element.width === 'string' ? props.element.width : undefined }}
        >
            {props.children}
        </SlateElement>
    );
}
function CodeBlock(props: SlateElementProps) {
    return (
        <SlateElement {...props} as="pre" className="my-3 overflow-x-auto rounded-md bg-muted p-4 font-mono text-sm">
            <code>{props.children}</code>
        </SlateElement>
    );
}
function CodeLine(props: SlateElementProps) {
    return (
        <SlateElement {...props} as="div">
            {props.children}
        </SlateElement>
    );
}
function CodeSyntax(props: SlateLeafProps) {
    return (
        <SlateLeaf {...props} className={typeof props.leaf.className === 'string' ? props.leaf.className : undefined}>
            {props.children}
        </SlateLeaf>
    );
}
function Equation(props: SlateElementProps) {
    const ref = useRef<HTMLDivElement>(null);
    const expression = equationExpression(props.element);
    useEffect(() => {
        if (ref.current)
            katex.render(expression, ref.current, { displayMode: true, throwOnError: false, trust: false });
    }, [expression]);
    return (
        <SlateElement {...props} className="my-3 overflow-x-auto">
            <div ref={ref} />
            {props.children}
        </SlateElement>
    );
}
function InlineEquation(props: SlateElementProps) {
    const ref = useRef<HTMLSpanElement>(null);
    const expression = equationExpression(props.element);
    useEffect(() => {
        if (ref.current) katex.render(expression, ref.current, { throwOnError: false, trust: false });
    }, [expression]);
    return (
        <SlateElement {...props} as="span">
            <span ref={ref} contentEditable={false} />
            {props.children}
        </SlateElement>
    );
}
function Youtube(props: SlateElementProps) {
    const { t: tEditor } = useTranslation('editor');

    const id = youtubeVideoId(props.element.url);
    return (
        <SlateElement {...props} className="my-3">
            {id && (
                <iframe
                    title={tEditor('youtubeVideo')}
                    className="aspect-video w-full print:hidden"
                    src={`https://www.youtube-nocookie.com/embed/${id}`}
                    allowFullScreen
                />
            )}
            {id && (
                <a
                    className="hidden break-all text-primary underline print:block"
                    href={`https://www.youtube.com/watch?v=${id}`}
                >
                    {tEditor('youtubePrintLink', { url: `https://www.youtube.com/watch?v=${id}` })}
                </a>
            )}
            {props.children}
        </SlateElement>
    );
}
function TableOfContents(props: SlateElementProps) {
    const { t: tEditor } = useTranslation('editor');

    const headings = props.editor.children.filter((node) => 'type' in node && /^h[1-6]$/.test(String(node.type)));
    return (
        <SlateElement {...props} className="my-3">
            <nav aria-label={tEditor('tableOfContents')} className="space-y-1">
                <p className="text-sm font-semibold">{tEditor('tableOfContents')}</p>
                {headings.map((heading, index) => {
                    const id = typeof heading.id === 'string' ? heading.id : '';
                    return id ? (
                        <a key={id} href={`#${encodeURIComponent(id)}`} className="block text-sm text-muted-foreground">
                            {NodeApi.string(heading)}
                        </a>
                    ) : (
                        // biome-ignore lint/suspicious/noArrayIndexKey: The static heading list has no state and does not change.
                        <p key={index} className="text-sm text-muted-foreground">
                            {NodeApi.string(heading)}
                        </p>
                    );
                })}
            </nav>
            {props.children}
        </SlateElement>
    );
}

export const BaseOtherKit = [
    BaseCalloutPlugin.withComponent(Callout),
    BaseColumnPlugin.withComponent(Columns),
    BaseColumnItemPlugin.withComponent(Column),
    BaseCodeBlockPlugin.withComponent(CodeBlock),
    BaseCodeLinePlugin.withComponent(CodeLine),
    BaseCodeSyntaxPlugin.withComponent(CodeSyntax),
    BaseEquationPlugin.withComponent(Equation),
    BaseInlineEquationPlugin.withComponent(InlineEquation),
    BaseMediaEmbedPlugin.withComponent(Youtube),
    BaseTocPlugin.withComponent(TableOfContents),
];

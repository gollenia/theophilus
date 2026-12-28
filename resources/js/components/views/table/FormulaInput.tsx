import { autocompletion, type Completion, startCompletion } from '@codemirror/autocomplete';
import { defaultKeymap, history, historyKeymap } from '@codemirror/commands';
import { Decoration, EditorView, keymap, ViewPlugin, WidgetType } from '@codemirror/view';
import { usePage } from '@inertiajs/react';
import CodeMirror, { type ReactCodeMirrorRef } from '@uiw/react-codemirror';
import { CircleHelp, CodeXml, Plus } from 'lucide-react';
import { useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { type Catalogs, inputs } from '@/components/catalogs/catalog';
import { Button } from '@/components/ui/button';
import { ButtonGroup } from '@/components/ui/button-group';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { ControlTooltip } from '@/components/ui/tooltip';
import { type FormulaSources, formulaReferences } from './formulaReferences';
import { numericField } from './repeater';

class Reference extends WidgetType {
    constructor(readonly label: string) {
        super();
    }
    eq(other: Reference) {
        return this.label === other.label;
    }
    toDOM() {
        const tag = document.createElement('span');
        tag.className =
            'inline-block max-w-full truncate align-middle rounded-md bg-accent px-1.5 py-0.5 font-sans text-sm font-medium text-accent-foreground';
        tag.textContent = this.label;
        return tag;
    }
}
function marks(sources: FormulaSources) {
    const decorate = (view: EditorView) =>
        Decoration.set(
            formulaReferences(view.state.doc.toString(), sources).map(({ from, to, label }) =>
                Decoration.replace({ widget: new Reference(label) }).range(from, to),
            ),
        );
    return ViewPlugin.define(
        (view) => ({
            decorations: decorate(view),
            update(update) {
                if (update.docChanged) this.decorations = decorate(update.view);
            },
        }),
        {
            decorations: (plugin) => plugin.decorations,
            provide: (plugin) =>
                EditorView.atomicRanges.of((view) => view.plugin(plugin)?.decorations ?? Decoration.none),
        },
    );
}
export default function FormulaInput({
    value,
    onChange,
    properties,
    fields,
}: {
    value: string;
    onChange: (text: string) => void;
    properties?: import('./types').CollectionProperty[];
    fields?: import('./repeater').RepeaterField[];
}) {
    const { t } = useTranslation('collections');
    const editor = useRef<ReactCodeMirrorRef>(null);
    const [raw, setRaw] = useState(false);
    const change = useRef(onChange);
    useLayoutEffect(() => {
        change.current = onChange;
    }, [onChange]);
    const update = useCallback((text: string) => change.current(text), []);
    const { catalogs } = usePage<{ catalogs: Catalogs }>().props;
    const sources = useMemo<FormulaSources>(
        () =>
            fields
                ? { fields: inputs(fields, catalogs).filter((f) => f.type === 'number') }
                : { properties: properties ?? [] },
        [properties, fields, catalogs],
    );
    const extensions = useMemo(() => {
        const options: Completion[] = [];
        if ('fields' in sources) {
            for (const field of sources.fields)
                options.push({ label: field.label, apply: field.key, type: 'variable' });
        } else {
            for (const p of sources.properties) {
                if (p.type === 'catalog' && !p.configuration?.multiple)
                    for (const f of p.catalog?.fields ?? [])
                        options.push({
                            label: `${p.name} › ${f.label}`,
                            apply: `catalog(${p.id}, "${f.key}")`,
                            type: 'variable',
                        });
                if (p.type !== 'repeater') {
                    options.push({ label: p.name, apply: `prop(${p.id})`, type: 'variable' });
                    options.push({ label: `has_value · ${p.name}`, apply: `has_value(${p.id})`, type: 'function' });
                    continue;
                }
                options.push({
                    label: `${p.name} · ${t('repeater.count')}`,
                    apply: `row_count(${p.id})`,
                    type: 'function',
                });
                const numbers = inputs(p.configuration?.fields ?? [], catalogs).filter(numericField);
                for (const f of numbers) {
                    for (const mode of ['sum', 'avg', 'max', 'min'] as const)
                        options.push({
                            label: `${p.name} · ${f.label} · ${t(`repeater.${mode}`)}`,
                            apply: `row_${mode}(${p.id}, "${f.key}")`,
                            type: 'function',
                        });
                }
                if (numbers.length === 2)
                    options.push({
                        label: `${p.name} · ${t('repeater.product')}`,
                        apply: `row_sum(${p.id}, "${numbers[0].key} * ${numbers[1].key}")`,
                        type: 'function',
                    });
            }
            for (const fn of ['avg', 'median', 'min', 'max'])
                options.push({ label: fn, apply: `${fn}(`, type: 'function' });
        }
        return [
            EditorView.lineWrapping,
            history(),
            EditorView.contentAttributes.of({ 'aria-label': t('formula'), spellcheck: 'false', autocapitalize: 'off' }),
            raw ? [] : marks(sources),
            autocompletion({
                override: [
                    (context) => {
                        const row = context.matchBefore(/row_(?:sum|min|max|avg)\(\s*\d+\s*,\s*["'][^"']*$/);
                        const rowId = row?.text.match(/\d+/)?.[0];
                        const nested =
                            'properties' in sources && rowId
                                ? inputs(
                                      sources.properties.find((p) => p.id === Number(rowId))?.configuration?.fields ??
                                          [],
                                      catalogs,
                                  ).filter(numericField)
                                : undefined;
                        const word = context.matchBefore(/[\p{L}\p{N}_]+/u);
                        if (!context.explicit && !word) return null;
                        return {
                            from: context.explicit ? context.pos : (word?.from ?? context.pos),
                            options: nested
                                ? nested.map((f) => ({ label: f.label, apply: f.key, type: 'variable' }))
                                : options,
                        };
                    },
                ],
                activateOnTyping: true,
                icons: true,
            }),
            keymap.of([...defaultKeymap, ...historyKeymap]),
            EditorView.theme({
                '.cm-tooltip.cm-tooltip-autocomplete': {
                    backgroundColor: 'var(--popover)',
                    color: 'var(--popover-foreground)',
                    border: '1px solid var(--border)',
                    borderRadius: '0.5rem',
                    overflow: 'hidden',
                    boxShadow: 'var(--shadow-md)',
                },
                '.cm-tooltip.cm-tooltip-autocomplete > ul': {
                    maxWidth: 'min(22rem, 85vw)',
                    fontFamily: 'var(--font-sans)',
                    maxHeight: 'min(17rem, 38dvh)',
                    minWidth: 'min(16rem, 85vw)',
                    fontSize: '0.875rem',
                },
                '.cm-tooltip.cm-tooltip-autocomplete > ul > li': {
                    padding: '0.625rem',
                    lineHeight: 1.4,
                    whiteSpace: 'normal',
                    overflowWrap: 'anywhere',
                },
                '.cm-tooltip.cm-tooltip-autocomplete > ul > li[aria-selected]': {
                    backgroundColor: 'var(--accent)',
                    color: 'var(--accent-foreground)',
                },
                '.cm-completionMatchedText': { textDecoration: 'none', fontWeight: 'bold' },
            }),
        ];
    }, [sources, raw, t, catalogs]);
    function insert(text: string) {
        const view = editor.current?.view;
        if (!view) return;
        view.dispatch({ ...view.state.replaceSelection(text), scrollIntoView: true, userEvent: 'input' });
        view.focus();
    }
    return (
        <div className="flex min-w-0 flex-col gap-2">
            <div className="flex items-center gap-1">
                <span className="mr-auto text-sm font-medium">{t('expressionLabel')}</span>
                <ControlTooltip label={t('formulaCode')}>
                    <Button
                        type="button"
                        size="icon-sm"
                        variant={raw ? 'secondary' : 'ghost'}
                        aria-label={t('formulaCode')}
                        aria-pressed={raw}
                        onClick={() => setRaw(!raw)}
                    >
                        <CodeXml />
                    </Button>
                </ControlTooltip>
                <Popover>
                    <PopoverTrigger
                        render={
                            <Button type="button" size="icon-sm" variant="ghost" aria-label={t('formulaHelp')}>
                                <CircleHelp />
                            </Button>
                        }
                    />
                    <PopoverContent className="max-w-[calc(100vw-2rem)] gap-2 text-sm">
                        {fields ? (
                            t('repeater.formulaHelp')
                        ) : (
                            <>
                                <strong>{t('formulaHelp')}</strong>
                                <code>{['avg', 'median', 'min', 'max'].map((fn) => `${fn}(a, b)`).join(' · ')}</code>
                                <p>{t('formulaCondition')}</p>
                                <code>{t('formulaConditionExample')}</code>
                                <p>{t('formulaOperators')}</p>
                                <p>{t('repeater.help')}</p>
                            </>
                        )}
                    </PopoverContent>
                </Popover>
            </div>
            <div className="min-w-0 rounded-lg border border-input bg-card focus-within:border-ring focus-within:ring-2 focus-within:ring-ring/20">
                <CodeMirror
                    ref={editor}
                    basicSetup={false}
                    theme="none"
                    indentWithTab={false}
                    value={value}
                    onChange={update}
                    extensions={extensions}
                    placeholder={t('formulaPlaceholder')}
                    className="px-2 py-1 text-base md:text-sm [&_.cm-editor]:outline-none! [&_.cm-content]:min-h-16 [&_.cm-content]:leading-8 [&_.cm-scroller]:max-h-52 [&_.cm-placeholder]:font-sans [&_.cm-placeholder]:text-muted-foreground"
                />
                <ButtonGroup className="w-full border-t border-border bg-muted/50 rounded-b-lg">
                    {['+', '-', '*', '/', '(', ')'].map((op, i) => (
                        <Button
                            key={op}
                            type="button"
                            variant="ghost"
                            className="h-10 min-w-0 flex-1 px-0 text-base"
                            onClick={() => insert(i < 4 ? ` ${op} ` : op)}
                        >
                            {['+', '−', '×', '÷', '(', ')'][i]}
                        </Button>
                    ))}
                </ButtonGroup>
            </div>

            {'fields' in sources && sources.fields.length <= 6 ? (
                <div className="flex flex-wrap gap-1">
                    {sources.fields.length ? (
                        sources.fields.map((field) => (
                            <Button
                                type="button"
                                key={field.key}
                                variant="secondary"
                                size="sm"
                                className="max-w-full"
                                onClick={() => insert(field.key)}
                            >
                                <Plus />
                                <span className="truncate">{field.label}</span>
                            </Button>
                        ))
                    ) : (
                        <p className="text-xs text-muted-foreground">{t('repeater.formulaHelp')}</p>
                    )}
                </div>
            ) : (
                <Button
                    type="button"
                    variant="outline"
                    className="w-full"
                    onClick={() => {
                        const view = editor.current?.view;
                        if (view) {
                            view.focus();
                            startCompletion(view);
                        }
                    }}
                >
                    <Plus />
                    {fields ? t('repeater.insert') : t('insertProperty')}
                </Button>
            )}
        </div>
    );
}

import { useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import type { CollectionProperty } from './types';

export function FormulaEditor({
    value,
    onChange,
    properties,
    error,
}: {
    value: string;
    onChange: (value: string) => void;
    properties: CollectionProperty[];
    error?: string | null;
}) {
    const { t: tView } = useTranslation('collections');

    const input = useRef<HTMLTextAreaElement>(null);
    function insert(text: string) {
        const start = input.current?.selectionStart ?? value.length;
        const end = input.current?.selectionEnd ?? start;
        onChange(value.slice(0, start) + text + value.slice(end));
        requestAnimationFrame(() => {
            input.current?.focus();
            input.current?.setSelectionRange(start + text.length, start + text.length);
        });
    }
    return (
        <div className="grid gap-3">
            <Label className="text-sm font-medium" htmlFor="formula-expression">
                {tView('formula')}
            </Label>
            <textarea
                ref={input}
                id="formula-expression"
                className="min-h-24 w-full rounded-md border bg-background px-3 py-2 font-mono text-sm"
                value={value}
                onChange={(event) => onChange(event.target.value)}
                onKeyDown={(event) => {
                    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
                        event.preventDefault();
                        event.currentTarget.form?.requestSubmit();
                    }
                }}
                placeholder={tView('formulaExample')}
                aria-invalid={!!error}
                aria-describedby={error ? 'formula-error' : undefined}
            />
            {error && (
                <p id="formula-error" role="alert" className="text-sm text-destructive">
                    {error}
                </p>
            )}
            <div>
                <p className="mb-1 text-sm font-medium">{tView('insertProperty')}</p>
                <div className="flex max-h-56 flex-wrap gap-1 overflow-auto">
                    {properties.length ? (
                        properties.map((property) =>
                            property.type === 'repeater' ? (
                                <RepeaterFunctions key={property.id} property={property} insert={insert} />
                            ) : (
                                <Button
                                    key={property.id}
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    onClick={() => insert(`prop(${property.id})`)}
                                >
                                    {property.name}
                                </Button>
                            ),
                        )
                    ) : (
                        <p className="text-sm text-muted-foreground">{tView('noPropertiesAvailable')}</p>
                    )}
                </div>
            </div>
            <div className="space-y-1 text-sm text-muted-foreground">
                <p className="font-medium text-foreground">{tView('formulaHelp')}</p>
                <p>
                    <code>avg(a, b)</code> {tView('average')} <code>median(a, b)</code> {tView('median')}{' '}
                    <code>min(a, b)</code> / <code>max(a, b)</code>
                </p>
                <p>
                    <code>has_value(ID)</code> {tView('hasValue')} <code>has_value(1) ? prop(1) : 0</code>
                </p>
                <p>
                    <code>+ - * / %</code>
                    {tView('comparisons')} <code>&gt;=</code>, <code>and</code>, <code>or</code>
                    {tView('concat')} <code>~</code>
                    {tView('quoteText')}
                </p>
            </div>
        </div>
    );
}

function RepeaterFunctions({ property, insert }: { property: CollectionProperty; insert: (text: string) => void }) {
    const { t } = useTranslation('collections');
    const fields = property.configuration?.fields?.filter((field) => field.type === 'number') ?? [];
    return (
        <details className="w-full min-w-0 rounded-md border border-neutral-300 px-2 py-1 text-sm dark:border-neutral-700">
            <summary className="cursor-pointer truncate font-medium">{property.name}</summary>
            <div className="mt-2 grid min-w-0 gap-2">
                <Button
                    type="button"
                    className="justify-self-start"
                    variant="outline"
                    size="sm"
                    onClick={() => insert(`row_count(${property.id})`)}
                >
                    {t('repeater.count')}
                </Button>
                {fields.map((field) => (
                    <div key={field.key}>
                        <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className="max-w-full"
                            title={t('repeater.insert')}
                            onClick={() => insert(field.key)}
                        >
                            <span className="truncate">{field.label}</span>
                            <code className="truncate text-xs text-muted-foreground">{field.key}</code>
                        </Button>
                        <div className="flex flex-wrap gap-1">
                            {(['sum', 'max', 'min', 'avg'] as const).map((method) => (
                                <Button
                                    key={method}
                                    type="button"
                                    size="sm"
                                    variant="outline"
                                    onClick={() => insert(`row_${method}(${property.id}, "${field.key}")`)}
                                >
                                    {t(`repeater.${method}`)}
                                </Button>
                            ))}
                        </div>
                    </div>
                ))}
                {fields.length === 2 && (
                    <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => insert(`row_sum(${property.id}, "${fields[0].key} * ${fields[1].key}")`)}
                    >
                        {t('repeater.product')}
                    </Button>
                )}
                {fields.length > 0 && <p className="text-xs text-muted-foreground">{t('repeater.help')}</p>}
            </div>
        </details>
    );
}

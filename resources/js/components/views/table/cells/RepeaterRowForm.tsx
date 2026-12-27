import { useId, useLayoutEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { CatalogPicker } from '@/components/catalogs/CatalogPicker';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { type createFormulaDraft, previewResults } from '../formulaPreview';
import { fieldUnit, fieldValue, normalizeRow, type RepeaterField, type RepeaterRow, unitKey } from '../repeater';
import type { CollectionEntry, CollectionProperty } from '../types';
import { usePropertyFormatters } from '../usePropertyFormatters';
import { DateEditor } from './DateCell';

function InputField({
    field,
    value,
    onChange,
}: {
    field: RepeaterField;
    value: RepeaterRow[string];
    onChange: (value: RepeaterRow[string]) => void;
}) {
    const { t } = useTranslation('collections');
    if (field.type === 'catalog')
        return (
            <CatalogPicker catalog={field.catalog} value={typeof value === 'string' ? value : null} onSave={onChange} />
        );
    if (field.type === 'date')
        return <DateEditor label={field.label} value={typeof value === 'string' ? value : null} onSave={onChange} />;
    if (field.type === 'boolean')
        return (
            <Checkbox aria-label={field.label} checked={value === true} onCheckedChange={onChange} className="size-5" />
        );
    if (field.type === 'select')
        return (
            <Select value={String(value ?? '')} onValueChange={(v) => onChange(v || null)}>
                <SelectTrigger aria-label={field.label} className="w-full min-w-0">
                    <SelectValue className="truncate">{value || t('noSelection')}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                    <SelectItem value="">{t('noSelection')}</SelectItem>
                    {field.options?.map((option) => (
                        <SelectItem key={option} value={option}>
                            {option}
                        </SelectItem>
                    ))}
                </SelectContent>
            </Select>
        );
    return (
        <Input
            aria-label={field.label}
            type={field.type}
            step={field.type === 'number' ? 'any' : undefined}
            maxLength={2000}
            value={String(value ?? '')}
            onChange={(event) => onChange(event.target.value || null)}
        />
    );
}

function RowUnitInput({
    field,
    rows,
    value,
    onChange,
}: {
    field: RepeaterField;
    rows: { values: RepeaterRow }[];
    value: RepeaterRow[string];
    onChange: (value: string) => void;
}) {
    const { t } = useTranslation('collections');
    const id = useId();
    const suggestions = new Set(rows.map(({ values }) => fieldUnit(field, values)).filter(Boolean));
    return (
        <div className="w-2/5 shrink-0">
            <Input
                list={id}
                autoComplete="off"
                maxLength={50}
                aria-label={t('repeater.unitFor', { name: field.label })}
                placeholder={t('repeater.unit')}
                value={typeof value === 'string' ? value : ''}
                onChange={(event) => onChange(event.target.value)}
            />
            <datalist id={id}>
                {[...suggestions].map((unit) => (
                    <option key={unit} value={unit ?? ''} />
                ))}
            </datalist>
        </div>
    );
}

export function RepeaterRowForm({
    rows,
    entry,
    properties,
    formulaDraft,
    initial,
    schema,
    index,
    pending,
    error,
    onCancel,
    onSubmit,
}: {
    entry: CollectionEntry;
    properties: CollectionProperty[];
    formulaDraft?: ReturnType<typeof createFormulaDraft>;
    rows: { values: RepeaterRow }[];
    initial: RepeaterRow;
    schema: CollectionProperty;
    index: number;
    pending: boolean;
    error: string;
    onCancel: () => void;
    onSubmit: (draft: RepeaterRow) => Promise<void>;
}) {
    const { t } = useTranslation('collections');
    const { formatField, formatFormulaValue } = usePropertyFormatters();
    const [values, setValues] = useState(initial);
    const fields = schema.configuration?.fields ?? [];
    const previews = useMemo(() => {
        const draft = normalizeRow(schema.configuration?.fields ?? [], values);
        const next = rows.map((row) => row.values);
        if (index >= 0) next[index] = draft;
        else if (Object.keys(draft).length) next.push(draft);
        return previewResults(entry, properties, { property_id: schema.id, rows: next });
    }, [entry, properties, rows, index, values, schema]);
    useLayoutEffect(() => {
        formulaDraft?.publish(entry.id, previews);
        return formulaDraft?.clear;
    }, [entry.id, formulaDraft, previews]);
    return (
        <Dialog
            open
            onOpenChange={(open) => {
                if (!open && !pending) onCancel();
            }}
        >
            <DialogContent
                className="flex max-h-[90dvh] flex-col gap-4 overflow-hidden p-4 sm:p-6"
                onKeyDown={(event) => event.stopPropagation()}
                showCloseButton={!pending}
            >
                <DialogHeader>
                    <DialogTitle className="pr-8">
                        {index < 0 ? t('repeater.newRow') : t('repeater.entry', { count: index + 1 })}
                    </DialogTitle>
                    <p className="truncate text-sm text-muted-foreground">{schema.name}</p>
                </DialogHeader>
                <form
                    className="flex min-h-0 flex-col gap-4"
                    onSubmit={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        void onSubmit(values);
                    }}
                >
                    <fieldset disabled={pending} className="grid min-h-0 min-w-0 gap-4 overflow-auto p-1">
                        {fields.map((field) => (
                            <div key={field.key} className="grid min-w-0 gap-1.5">
                                <span className="text-sm font-medium wrap-anywhere">{field.label}</span>
                                {field.type === 'formula' ? (
                                    <output aria-label={field.label} className="tabular-nums">
                                        {formatField(field, fieldValue(field, values)) || '—'}
                                    </output>
                                ) : (
                                    <div
                                        className={
                                            field.type === 'number' ? 'flex min-w-0 items-center gap-2' : 'contents'
                                        }
                                    >
                                        <InputField
                                            field={field}
                                            value={values[field.key]}
                                            onChange={(value) => setValues((prev) => ({ ...prev, [field.key]: value }))}
                                        />
                                        {field.type === 'number' &&
                                            (field.variable_unit ? (
                                                <RowUnitInput
                                                    field={field}
                                                    rows={rows}
                                                    value={values[unitKey(field)]}
                                                    onChange={(unit) =>
                                                        setValues((prev) => ({ ...prev, [unitKey(field)]: unit }))
                                                    }
                                                />
                                            ) : (
                                                field.unit && (
                                                    <span className="max-w-2/5 shrink-0 text-sm wrap-anywhere text-muted-foreground">
                                                        {field.unit}
                                                    </span>
                                                )
                                            ))}
                                    </div>
                                )}
                            </div>
                        ))}
                        {Object.keys(previews).length > 0 && (
                            <div className="grid gap-2 border-t border-neutral-300 pt-3 text-sm dark:border-neutral-700">
                                <span className="text-xs text-muted-foreground">{t('repeater.preview')}</span>
                                {properties.map(
                                    (p) =>
                                        previews[p.id] && (
                                            <div key={p.id} className="flex justify-between gap-3 wrap-anywhere">
                                                <span>{p.name}</span>
                                                <output
                                                    aria-label={p.name}
                                                    className="text-right font-medium tabular-nums"
                                                >
                                                    {formatFormulaValue(previews[p.id].value, p.configuration?.unit) ||
                                                        '—'}
                                                </output>
                                            </div>
                                        ),
                                )}
                            </div>
                        )}
                    </fieldset>
                    {error && (
                        <p role="alert" className="text-sm text-destructive">
                            {error}
                        </p>
                    )}
                    <div className="flex justify-end gap-2 [&>button]:max-sm:h-11 [&>button]:max-sm:flex-1">
                        <Button type="button" disabled={pending} variant="outline" onClick={onCancel}>
                            {t('cancel')}
                        </Button>
                        <Button type="submit" disabled={pending}>
                            {t('save')}
                        </Button>
                    </div>
                </form>
            </DialogContent>
        </Dialog>
    );
}

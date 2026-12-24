import { ArrowDown, ArrowUp, ChartLine, Ellipsis, ListPlus, Pencil, Plus, Table2, Trash2 } from 'lucide-react';
import { lazy, Suspense, useLayoutEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { type createFormulaDraft, previewResults } from '../formulaPreview';
import {
    fieldValue,
    move,
    normalizeRow,
    numericField,
    type RepeaterField,
    type RepeaterRow,
    readRows,
} from '../repeater';
import type { CollectionEntry, CollectionProperty, PropertyValue } from '../types';
import { usePropertyFormatters } from '../usePropertyFormatters';

import { DateEditor } from './DateCell';

const RepeaterChart = lazy(() => import('./RepeaterChart'));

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

const maxRows = 500;
type Row = { id: string; values: RepeaterRow };
function rowDraft(values: RepeaterRow): Row {
    return { id: crypto.randomUUID(), values };
}

export type SaveRows = (
    entry: CollectionEntry,
    property: CollectionProperty,
    rows: RepeaterRow[],
) => Promise<PropertyValue>;

type PreviewContext = {
    properties: CollectionProperty[];
    formulaDraft?: ReturnType<typeof createFormulaDraft>;
    entry: CollectionEntry;
};

export function RepeaterEditor({
    properties,
    formulaDraft,
    entry,
    property,
    onSave,
    onClose,
}: PreviewContext & {
    property: CollectionProperty;
    onSave: SaveRows;
    onClose: () => void;
}) {
    const { t } = useTranslation('collections');
    const { formatField } = usePropertyFormatters();
    // Only advance the revision on our own successful writes, never on a background reload.
    const [original, setOriginal] = useState(entry);
    const [chart, setChart] = useState(false);
    const { t: tDash } = useTranslation('dashboard');
    const [schema] = useState(property);
    const fields = schema.configuration?.fields ?? [];
    const [rows, setRows] = useState(() =>
        readRows(original.property_values.find((v) => v.property_id === schema.id)?.value_text).map(rowDraft),
    );
    const [editing, setEditing] = useState<Row | null>(null);
    const [removing, setRemoving] = useState<Row | null>(null);
    const [pending, setPending] = useState(false);
    const [error, setError] = useState('');
    const editIndex = rows.findIndex((row) => row.id === editing?.id);
    function edit(row: Row | null) {
        setError('');
        setEditing(row);
    }
    function create() {
        edit(rowDraft(Object.fromEntries(fields.filter((f) => f.type === 'boolean').map((f) => [f.key, false]))));
    }
    async function persist(next: Row[]) {
        if (pending) return false;
        setPending(true);
        setError('');
        try {
            const saved = await onSave(
                original,
                schema,
                next.map((row) => row.values),
            );
            const values = readRows(saved.value_text);
            setOriginal({
                ...original,
                property_values: [...original.property_values.filter((v) => v.property_id !== schema.id), saved],
            });
            setRows(next.map((row, i) => ({ ...row, values: values[i] })));
            return true;
        } catch (e) {
            setError(e instanceof Error ? e.message : t('changeFailed'));
            return false;
        } finally {
            setPending(false);
        }
    }
    async function submit(draft: RepeaterRow, another: boolean) {
        if (!editing) return;
        const values = normalizeRow(fields, draft);
        if (!Object.keys(values).length) return setError(t('repeater.emptyRow'));
        const row = { ...editing, values };
        const next = editIndex === -1 ? [...rows, row] : rows.map((r) => (r.id === row.id ? row : r));
        if (await persist(next)) {
            if (another && next.length < maxRows) create();
            else edit(null);
        }
    }
    const alert = error && (
        <p role="alert" className="text-sm text-destructive">
            {error}
        </p>
    );
    return (
        <Dialog
            open
            onOpenChange={(open) => {
                if (!open && !pending && !editing && !removing) onClose();
            }}
        >
            <DialogContent
                className="flex max-h-[90dvh] flex-col gap-4 overflow-hidden p-4 sm:max-w-3xl sm:p-6"
                onKeyDown={(e) => e.stopPropagation()}
                showCloseButton={!pending}
            >
                <DialogHeader>
                    <DialogTitle className="flex min-w-0 items-center gap-2 pr-8">
                        <ListPlus className="size-5 shrink-0" />
                        <span className="truncate">{schema.name}</span>
                    </DialogTitle>
                    {entry.title && <p className="truncate text-sm text-muted-foreground">{entry.title}</p>}
                </DialogHeader>
                {rows.length > 0 && fields.some(numericField) && (
                    <div className="flex gap-1">
                        <Button
                            variant={chart ? 'ghost' : 'secondary'}
                            aria-pressed={!chart}
                            onClick={() => setChart(false)}
                        >
                            <Table2 /> {t('table')}
                        </Button>
                        <Button
                            variant={chart ? 'secondary' : 'ghost'}
                            aria-pressed={chart}
                            onClick={() => setChart(true)}
                        >
                            <ChartLine /> {tDash('chart')}
                        </Button>
                    </div>
                )}
                {chart ? (
                    <Suspense fallback={<p role="status">{tDash('loadingChart')}</p>}>
                        <RepeaterChart property={schema} entry={original} />
                    </Suspense>
                ) : (
                    <div className="min-h-0 overflow-auto overscroll-contain rounded-md border border-neutral-300 dark:border-neutral-700">
                        <table
                            className="w-full border-separate border-spacing-0 text-left text-sm tabular-nums"
                            aria-label={schema.name}
                        >
                            <thead className="sticky top-0 z-10 bg-muted text-xs text-muted-foreground">
                                <tr>
                                    <th scope="col" className="w-8 px-2 py-2 font-medium">
                                        #
                                    </th>
                                    {fields.map((field) => (
                                        <th
                                            key={field.key}
                                            scope="col"
                                            className="max-w-56 truncate px-2 py-2 font-medium"
                                        >
                                            {field.label}
                                        </th>
                                    ))}
                                    <th
                                        scope="col"
                                        className="sticky right-0 w-11 border-l border-neutral-300 bg-muted dark:border-neutral-700"
                                    >
                                        <span className="sr-only">{t('repeater.actions')}</span>
                                    </th>
                                </tr>
                            </thead>
                            <tbody>
                                {rows.map((row, index) => {
                                    const label = t('repeater.entry', { count: index + 1 });
                                    return (
                                        <tr
                                            key={row.id}
                                            className="bg-popover hover:bg-muted/60 [&>td]:border-t [&>td]:border-neutral-300 dark:[&>td]:border-neutral-700"
                                        >
                                            <td className="text-center text-xs text-muted-foreground">{index + 1}</td>
                                            {fields.map((field, i) => {
                                                const text = formatField(field, fieldValue(field, row.values)) || '—';
                                                return (
                                                    <td key={field.key} className="p-0">
                                                        <Button
                                                            variant="ghost"
                                                            className="h-11 w-full justify-start rounded-none px-2 font-normal hover:bg-transparent focus-visible:ring-inset"
                                                            disabled={pending}
                                                            tabIndex={i === 0 ? 0 : -1}
                                                            aria-label={`${label} · ${field.label} · ${text}`}
                                                            onClick={() => edit(row)}
                                                        >
                                                            <span className="max-w-56 truncate">{text}</span>
                                                        </Button>
                                                    </td>
                                                );
                                            })}
                                            <td className="sticky right-0 border-l bg-popover p-0">
                                                <DropdownMenu>
                                                    <DropdownMenuTrigger
                                                        render={
                                                            <Button
                                                                disabled={pending}
                                                                variant="ghost"
                                                                size="icon"
                                                                className="size-11"
                                                                aria-label={`${t('repeater.actions')} · ${label}`}
                                                            />
                                                        }
                                                    >
                                                        <Ellipsis />
                                                    </DropdownMenuTrigger>
                                                    <DropdownMenuContent
                                                        align="end"
                                                        className="w-48 [&_[role=menuitem]]:min-h-10"
                                                    >
                                                        <DropdownMenuItem onClick={() => edit(row)}>
                                                            <Pencil />
                                                            {t('edit')}
                                                        </DropdownMenuItem>
                                                        <DropdownMenuItem
                                                            disabled={index === 0}
                                                            onClick={() => void persist(move(rows, index, -1))}
                                                        >
                                                            <ArrowUp />
                                                            {t('repeater.up')}
                                                        </DropdownMenuItem>
                                                        <DropdownMenuItem
                                                            disabled={index === rows.length - 1}
                                                            onClick={() => void persist(move(rows, index, 1))}
                                                        >
                                                            <ArrowDown />
                                                            {t('repeater.down')}
                                                        </DropdownMenuItem>
                                                        <DropdownMenuSeparator />
                                                        <DropdownMenuItem
                                                            variant="destructive"
                                                            onClick={() => setRemoving(row)}
                                                        >
                                                            <Trash2 />
                                                            {t('delete')}
                                                        </DropdownMenuItem>
                                                    </DropdownMenuContent>
                                                </DropdownMenu>
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                        {!rows.length && (
                            <p className="sticky left-0 p-4 text-center text-sm text-muted-foreground">
                                {t('repeater.noRows')}
                            </p>
                        )}
                    </div>
                )}
                {!editing && alert}
                <DialogFooter className="flex-row items-center justify-between sm:justify-between">
                    <span className="text-xs text-muted-foreground">{t('repeater.rows', { count: rows.length })}</span>
                    <Button className="h-11 sm:h-9" disabled={pending || rows.length >= maxRows} onClick={create}>
                        <Plus />
                        {t('repeater.newRow')}
                    </Button>
                </DialogFooter>
                {removing && (
                    <ConfirmDialog
                        title={t('deleteEntry')}
                        description={t('repeater.remove', { count: rows.indexOf(removing) + 1 })}
                        confirmLabel={t('delete')}
                        onCancel={() => setRemoving(null)}
                        onConfirm={async () => {
                            await persist(rows.filter((row) => row.id !== removing.id));
                            setRemoving(null);
                        }}
                    />
                )}
                {editing && (
                    <RowForm
                        key={editing.id}
                        initial={editing.values}
                        rows={rows}
                        entry={original}
                        properties={properties}
                        formulaDraft={formulaDraft}
                        schema={schema}
                        index={editIndex}
                        canAddAnother={editIndex < 0 && rows.length + 1 < maxRows}
                        pending={pending}
                        error={error}
                        onCancel={() => edit(null)}
                        onSubmit={submit}
                    />
                )}
            </DialogContent>
        </Dialog>
    );
}

function RowForm({
    rows,
    entry,
    properties,
    formulaDraft,
    initial,
    schema,
    index,
    canAddAnother,
    pending,
    error,
    onCancel,
    onSubmit,
}: PreviewContext & {
    rows: Row[];
    initial: RepeaterRow;
    schema: CollectionProperty;
    index: number;
    canAddAnother: boolean;
    pending: boolean;
    error: string;
    onCancel: () => void;
    onSubmit: (draft: RepeaterRow, another: boolean) => Promise<void>;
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
                        const submitter = (e.nativeEvent as SubmitEvent).submitter;
                        void onSubmit(values, submitter?.getAttribute('name') === 'another');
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
                                    <InputField
                                        field={field}
                                        value={values[field.key]}
                                        onChange={(value) => setValues((prev) => ({ ...prev, [field.key]: value }))}
                                    />
                                )}
                            </div>
                        ))}
                        {Object.keys(previews).length > 0 && (
                            <div className="grid gap-2 border-t pt-3 text-sm">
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
                    <div className="grid gap-2">
                        <div className="flex justify-end gap-2 [&>button]:max-sm:h-11 [&>button]:max-sm:flex-1">
                            <Button type="button" disabled={pending} variant="outline" onClick={() => onCancel()}>
                                {t('cancel')}
                            </Button>
                            <Button type="submit" disabled={pending}>
                                {t('save')}
                            </Button>
                        </div>
                        {canAddAnother && (
                            <Button
                                type="submit"
                                name="another"
                                variant="ghost"
                                className="h-auto min-h-10 whitespace-normal"
                                disabled={pending}
                            >
                                <Plus />
                                {t('repeater.saveAnother')}
                            </Button>
                        )}
                    </div>
                </form>
            </DialogContent>
        </Dialog>
    );
}

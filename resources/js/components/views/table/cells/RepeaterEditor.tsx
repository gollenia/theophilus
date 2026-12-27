import { ArrowDown, ArrowUp, ChartLine, Ellipsis, ListPlus, Pencil, Plus, Table2, Trash2 } from 'lucide-react';
import { lazy, Suspense, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import type { createFormulaDraft } from '../formulaPreview';
import {
    fieldUnit,
    fieldValue,
    maxRepeaterRows,
    move,
    normalizeRow,
    numericField,
    type RepeaterRow,
    readRows,
} from '../repeater';
import type { CollectionEntry, CollectionProperty, PropertyValue } from '../types';
import { usePropertyFormatters } from '../usePropertyFormatters';

import { RepeaterRowForm } from './RepeaterRowForm';

const RepeaterChart = lazy(() => import('./RepeaterChart'));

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

export type RowAction = { type: 'add' } | { type: 'edit' | 'duplicate'; index: number };

export function RepeaterEditor({
    properties,
    formulaDraft,
    entry,
    property,
    onSave,
    onClose,
    rowAction,
}: PreviewContext & {
    property: CollectionProperty;
    onSave: SaveRows;
    onClose: () => void;
    rowAction?: RowAction;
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
    const [editing, setEditing] = useState<Row | null>(() => {
        if (!rowAction) return null;
        if (rowAction.type === 'add') return newRow();
        const source = rows[rowAction.index];
        return rowAction.type === 'edit' ? source : rowDraft({ ...source.values });
    });
    const [removing, setRemoving] = useState<Row | null>(null);
    const [pending, setPending] = useState(false);
    const [error, setError] = useState('');
    const editIndex = rows.findIndex((row) => row.id === editing?.id);
    function edit(row: Row | null) {
        setError('');
        if (rowAction && !row) return onClose();
        setEditing(row);
    }
    function newRow() {
        return rowDraft(Object.fromEntries(fields.filter((f) => f.type === 'boolean').map((f) => [f.key, false])));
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
    async function submit(draft: RepeaterRow) {
        if (!editing) return;
        const values = normalizeRow(fields, draft);
        if (!Object.keys(values).length) return setError(t('repeater.emptyRow'));
        const row = { ...editing, values };
        const next = editIndex === -1 ? [...rows, row] : rows.map((r) => (r.id === row.id ? row : r));
        if (await persist(next)) edit(null);
    }
    const form = editing && (
        <RepeaterRowForm
            key={editing.id}
            initial={editing.values}
            rows={rows}
            entry={original}
            properties={properties}
            formulaDraft={formulaDraft}
            schema={schema}
            index={editIndex}
            pending={pending}
            error={error}
            onCancel={() => edit(null)}
            onSubmit={submit}
        />
    );
    if (rowAction) return form;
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
                                                const text =
                                                    formatField(
                                                        field,
                                                        fieldValue(field, row.values),
                                                        fieldUnit(field, row.values),
                                                    ) || '—';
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
                    <Button
                        className="h-11 sm:h-9"
                        disabled={pending || rows.length >= maxRepeaterRows}
                        onClick={() => edit(newRow())}
                    >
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
                {form}
            </DialogContent>
        </Dialog>
    );
}

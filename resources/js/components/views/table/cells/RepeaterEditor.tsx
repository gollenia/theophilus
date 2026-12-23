import { ListPlus, Plus } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { RepeaterControls } from '../RepeaterFields';
import { move, type RepeaterField, type RepeaterRow, readRows } from '../repeater';
import type { CollectionEntry, CollectionProperty } from '../types';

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

function draft(values: RepeaterRow) {
    return { id: crypto.randomUUID(), values };
}

export type SaveRows = (entry: CollectionEntry, property: CollectionProperty, rows: RepeaterRow[]) => Promise<void>;

export function RepeaterEditor({
    entry,
    property,
    onClose,
    onSave,
}: {
    entry: CollectionEntry;
    property: CollectionProperty;
    onClose: () => void;
    onSave: SaveRows;
}) {
    const { t } = useTranslation('collections');
    // Keep the original revision even if a realtime refresh arrives while editing.
    const [original] = useState(entry);
    const [schema] = useState(property);
    const fields = schema.configuration?.fields ?? [];
    const blank = () =>
        draft(Object.fromEntries(fields.filter((f) => f.type === 'boolean').map((f) => [f.key, false])));
    const [rows, setRows] = useState(() => {
        const initial = readRows(original.property_values.find((v) => v.property_id === schema.id)?.value_text);
        return initial.length ? initial.map(draft) : [blank()];
    });
    const [error, setError] = useState('');
    const [pending, setPending] = useState(false);
    async function save() {
        const data = rows.map(({ values }) => {
            const row: RepeaterRow = {};
            for (const field of fields) {
                const value = values[field.key];
                if (value == null || String(value).trim() === '') continue;
                row[field.key] = field.type === 'number' ? Number(value) : value;
            }
            return row;
        });
        if (data.some((row) => !Object.keys(row).length)) return setError(t('repeater.emptyRow'));
        setPending(true);
        try {
            await onSave(original, schema, data);
            onClose();
        } catch (e) {
            setError(e instanceof Error ? e.message : t('changeFailed'));
            setPending(false);
        }
    }
    const grid = { gridTemplateColumns: `2rem repeat(${fields.length},minmax(9rem,1fr)) 6rem` };
    return (
        <Dialog
            open
            onOpenChange={(open) => {
                if (!open && !pending) onClose();
            }}
        >
            <DialogContent
                className="flex max-h-[90dvh] flex-col overflow-hidden sm:max-w-3xl"
                onKeyDown={(e) => e.stopPropagation()}
            >
                <DialogHeader>
                    <DialogTitle className="flex min-w-0 items-center gap-2 pr-6">
                        <ListPlus className="size-5 shrink-0" />
                        <span className="truncate">{schema.name}</span>
                    </DialogTitle>
                    {entry.title && <p className="truncate text-sm text-muted-foreground">{entry.title}</p>}
                </DialogHeader>
                <form
                    className="flex min-h-0 flex-col gap-4"
                    onSubmit={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        void save();
                    }}
                >
                    <div className="min-h-0 overflow-auto">
                        <div className="min-w-0 sm:w-max sm:min-w-full">
                            <div
                                style={grid}
                                className="sticky top-0 z-10 hidden items-center gap-3 border-b border-neutral-300 bg-background p-2 text-sm text-muted-foreground sm:grid dark:border-neutral-700"
                            >
                                <span>#</span>
                                {fields.map((field) => (
                                    <span key={field.key} className="max-w-64 truncate" title={field.label}>
                                        {field.label}
                                    </span>
                                ))}
                            </div>
                            {rows.map((row, i) => (
                                <div
                                    key={row.id}
                                    style={grid}
                                    className="flex flex-col gap-3 border-b border-neutral-300 p-2 last:border-0 sm:grid sm:items-center dark:border-neutral-700"
                                >
                                    <span className="hidden text-sm tabular-nums text-muted-foreground sm:block">
                                        {i + 1}
                                    </span>
                                    {fields.map((field) => (
                                        <div key={field.key} className="min-w-0 space-y-1">
                                            <span className="block text-sm wrap-anywhere sm:hidden">{field.label}</span>
                                            <InputField
                                                field={field}
                                                value={row.values[field.key]}
                                                onChange={(value) =>
                                                    setRows((items) =>
                                                        items.map((item) =>
                                                            item.id === row.id
                                                                ? {
                                                                      ...item,
                                                                      values: { ...item.values, [field.key]: value },
                                                                  }
                                                                : item,
                                                        ),
                                                    )
                                                }
                                            />
                                        </div>
                                    ))}
                                    <div className="flex items-center justify-between max-sm:order-first">
                                        <span className="text-sm font-medium sm:hidden">
                                            {t('repeater.entry', { count: i + 1 })}
                                        </span>
                                        <RepeaterControls
                                            index={i}
                                            count={rows.length}
                                            onMove={(n) => setRows(move(rows, i, n))}
                                            onDelete={() => setRows(rows.filter((r) => r !== row))}
                                        />
                                    </div>
                                </div>
                            ))}
                        </div>
                        <div className="sticky left-0 p-1">
                            <Button
                                type="button"
                                className="w-full"
                                variant="outline"
                                disabled={rows.length >= 500}
                                onClick={() => setRows([...rows, blank()])}
                            >
                                <Plus />
                                {t('repeater.addRow')}
                            </Button>
                        </div>
                    </div>
                    {error && (
                        <p role="alert" className="text-sm text-destructive">
                            {error}
                        </p>
                    )}
                    <DialogFooter>
                        <Button type="button" variant="outline" disabled={pending} onClick={onClose}>
                            {t('cancel')}
                        </Button>
                        <Button type="submit" disabled={pending}>
                            {t('save')}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}

import { closestCenter, DndContext, KeyboardSensor, PointerSensor, useSensor, useSensors } from '@dnd-kit/core';
import {
    SortableContext,
    sortableKeyboardCoordinates,
    useSortable,
    verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { ArrowLeft, ChevronRight, GripVertical, List, Monitor, Plus, Trash2 } from 'lucide-react';
import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { CatalogSelect } from '@/components/catalogs/CatalogPicker';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { InspectorSection } from '@/components/ui/inspector-section';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { FormulaEditor } from './FormulaEditor';
import { PropertyDetails, PropertyFormat, PropertyOptions } from './PropertySections';
import { propertyTypes } from './propertyTypes';
import { RepeaterPreviewValue } from './RepeaterPreviewValue';
import {
    fieldTypes,
    move,
    newField,
    numericField,
    previewModes,
    type RepeaterField,
    type RepeaterPreview,
} from './repeater';
import type { CollectionEntry, CollectionProperty } from './types';

import { usePropertyFormatters } from './usePropertyFormatters';

export function useRepeaterSettings(property?: CollectionProperty, entries?: CollectionEntry[]) {
    const [fields, setFields] = useState<RepeaterField[]>(property?.configuration?.fields ?? []);
    const [preview, setPreview] = useState<RepeaterPreview>(property?.configuration?.preview ?? { mode: 'compact' });
    const [editing, edit] = useState<RepeaterField | null>(null);
    function update(next: RepeaterField[]) {
        setFields(next);
        if (preview.mode !== 'compact' && preview.mode !== 'count') {
            const options = previewFields(next, preview.mode);
            if (!options.some((f) => f.key === preview.field)) {
                setPreview(options.length ? { ...preview, field: options[0].key, unit: null } : { mode: 'compact' });
            }
        }
        edit(null);
    }
    return {
        data: { fields: fieldData(fields), preview },
        valid: fields.length > 0 && (preview.mode === 'count' || preview.mode === 'compact' || !!preview.field),
        editor: editing && (
            <FieldEditor
                initial={editing}
                fields={fields}
                originalFields={property?.configuration?.fields}
                cancel={() => edit(null)}
                update={update}
            />
        ),
        overview: (
            <RepeaterFields
                fields={fields}
                edit={edit}
                onChange={setFields}
                preview={preview}
                onPreview={setPreview}
                entries={entries}
                propertyId={property?.id}
            />
        ),
    };
}

function RepeaterFields({
    fields,
    edit,
    onChange,
    preview,
    onPreview,
    entries,
    propertyId,
}: {
    fields: RepeaterField[];
    edit: (field: RepeaterField) => void;
    onChange: (fields: RepeaterField[]) => void;
    preview: RepeaterPreview;
    onPreview: (preview: RepeaterPreview) => void;
    entries?: CollectionEntry[];
    propertyId?: number;
}) {
    const { t } = useTranslation('collections');
    const sensors = useSensors(
        useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
        useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
    );
    const formats = usePropertyFormatters();
    let sample: string | null | undefined;
    for (const entry of entries ?? []) {
        sample = entry.property_values.find((v) => v.property_id === propertyId)?.value_text;
        if (sample && sample !== '[]') break;
    }
    const pendingFormula = fields.some(
        (f) =>
            f.type === 'formula' &&
            f.instructions === undefined &&
            (preview.mode === 'compact' || preview.field === f.key),
    );
    const position = (id: string | number) =>
        t('repeater.position', { index: fields.findIndex((f) => f.key === id) + 1, total: fields.length });
    const result = formats.repeater({ configuration: { fields, preview } }, sample);
    return (
        <>
            <InspectorSection title={t('repeater.fields')} icon={<List />}>
                <DndContext
                    accessibility={{
                        screenReaderInstructions: { draggable: t('repeater.sortHelp') },
                        announcements: {
                            onDragStart: ({ active }) => position(active.id),
                            onDragOver: ({ over }) => (over ? position(over.id) : undefined),
                            onDragEnd: ({ over, active }) => position(over?.id ?? active.id),
                            onDragCancel: ({ active }) => position(active.id),
                        },
                    }}
                    sensors={sensors}
                    collisionDetection={closestCenter}
                    onDragEnd={({ active, over }) => {
                        if (!over || active.id === over.id) return;
                        const from = fields.findIndex((f) => f.key === active.id);
                        const to = fields.findIndex((f) => f.key === over.id);
                        if (from >= 0 && to >= 0) onChange(move(fields, from, to - from));
                    }}
                >
                    <SortableContext items={fields.map((f) => f.key)} strategy={verticalListSortingStrategy}>
                        <div className="divide-y divide-neutral-300 dark:divide-neutral-700">
                            {fields.map((field) => (
                                <FieldRow key={field.key} field={field} onEdit={() => edit(field)} />
                            ))}
                        </div>
                    </SortableContext>
                </DndContext>
                <Button
                    type="button"
                    className="mt-2 w-full"
                    variant="outline"
                    disabled={fields.length >= 24}
                    onClick={() => edit(newField())}
                >
                    <Plus />
                    {t('repeater.addField')}
                </Button>
            </InspectorSection>
            <InspectorSection title={t('repeater.cell')} icon={<Monitor />}>
                <PreviewSettings fields={fields} preview={preview} onChange={onPreview} />
                <div className="mt-3 rounded-md bg-muted p-2 text-sm">
                    <p className="mb-1 text-xs text-muted-foreground">{t('repeater.preview')}</p>
                    {pendingFormula ? (
                        t('repeater.pendingPreview')
                    ) : result.value ? (
                        <RepeaterPreviewValue preview={result} />
                    ) : (
                        t('repeater.noRows')
                    )}
                </div>
            </InspectorSection>
        </>
    );
}

function FieldRow({ field, onEdit }: { field: RepeaterField; onEdit: () => void }) {
    const { t } = useTranslation('collections');
    const Icon = propertyTypes[field.type].icon;
    const { setNodeRef, setActivatorNodeRef, attributes, listeners, transform, transition, isDragging } = useSortable({
        id: field.key,
    });
    return (
        <div
            ref={setNodeRef}
            className="relative flex min-w-0 items-center bg-card"
            style={{ transform: CSS.Transform.toString(transform), transition, zIndex: isDragging ? 1 : undefined }}
        >
            <Button
                type="button"
                ref={setActivatorNodeRef}
                {...attributes}
                {...listeners}
                variant="ghost"
                size="icon"
                className="-ml-2 h-11 touch-none cursor-grab text-muted-foreground"
                aria-label={t('repeater.moveField', { name: field.label })}
            >
                <GripVertical />
            </Button>
            <Button type="button" variant="ghost" className="h-12 min-w-0 flex-1 justify-start px-1" onClick={onEdit}>
                <Icon className="text-muted-foreground" />
                <span className="flex-1 truncate text-left">{field.label}</span>
                <span className="max-w-[40%] truncate text-xs text-muted-foreground">{t(`types.${field.type}`)}</span>
                <ChevronRight />
            </Button>
        </div>
    );
}

function FieldEditor({
    initial,
    originalFields = [],
    fields,
    cancel,
    update,
}: {
    initial: RepeaterField;
    originalFields?: RepeaterField[];
    fields: RepeaterField[];
    cancel: () => void;
    update: (fields: RepeaterField[]) => void;
}) {
    const { t } = useTranslation('collections');
    const [field, setField] = useState(initial);
    const existing = fields.includes(initial);
    const patch = (changes: Partial<RepeaterField>) => setField({ ...field, ...changes });
    const unitMode = field.variable_unit ? 'variable' : field.unit != null ? 'fixed' : 'none';
    const valid =
        field.label.trim() &&
        (field.type !== 'number' || unitMode !== 'fixed' || field.unit?.trim()) &&
        (field.type !== 'catalog' || !!field.catalog_id) &&
        (field.type !== 'select' || field.options?.some((o) => o.trim())) &&
        (field.type !== 'formula' || field.expression?.trim());
    const id = useId();
    return (
        <form
            className="grid grid-cols-1 gap-3"
            onSubmit={(event) => {
                event.preventDefault();
                if (!valid) return;
                const next = {
                    ...field,
                    label: field.label.trim(),
                    key: fieldKey(field, new Set([...originalFields, ...fields].map((f) => f.key))),
                };
                update(existing ? fields.map((f) => (f === initial ? next : f)) : [...fields, next]);
            }}
        >
            <Button type="button" variant="ghost" className="justify-self-start" onClick={cancel}>
                <ArrowLeft />
                {t('repeater.fields')}
            </Button>
            <PropertyDetails title={existing ? t('repeater.editField') : t('repeater.addField')}>
                <Label htmlFor={id}>{t('name')}</Label>
                <Input
                    autoFocus
                    id={id}
                    required
                    maxLength={100}
                    value={field.label}
                    onChange={(e) => patch({ label: e.target.value })}
                />
                <Label htmlFor={`${id}-type`}>{t('type')}</Label>
                <Select
                    value={field.type}
                    onValueChange={(type) => {
                        if (type && type !== field.type)
                            patch({
                                type,
                                options: type === 'select' ? [] : undefined,
                                expression: undefined,
                                instructions: undefined,
                                unit: undefined,
                                variable_unit: undefined,
                                decimal_places: undefined,
                            });
                    }}
                >
                    <SelectTrigger id={`${id}-type`} className="w-full">
                        <SelectValue>{t(`types.${field.type}`)}</SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                        {fieldTypes.map((type) => {
                            const Icon = propertyTypes[type].icon;
                            return (
                                <SelectItem key={type} value={type}>
                                    <Icon className="size-4" />
                                    {t(`types.${type}`)}
                                </SelectItem>
                            );
                        })}
                    </SelectContent>
                </Select>
                {field.type === 'number' && (
                    <div className="grid min-w-0 gap-2">
                        <Label htmlFor={`${id}-unit`}>{t('repeater.unit')}</Label>
                        <Select
                            value={unitMode}
                            onValueChange={(mode) => {
                                if (mode)
                                    patch({
                                        variable_unit: mode === 'variable',
                                        unit: mode === 'fixed' ? (field.unit ?? '') : undefined,
                                    });
                            }}
                        >
                            <SelectTrigger id={`${id}-unit`} className="w-full">
                                <SelectValue>
                                    {t(
                                        unitMode === 'variable'
                                            ? 'repeater.unitVariable'
                                            : unitMode === 'fixed'
                                              ? 'repeater.unitFixed'
                                              : 'repeater.unitNone',
                                    )}
                                </SelectValue>
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="none">{t('repeater.unitNone')}</SelectItem>
                                <SelectItem value="fixed">{t('repeater.unitFixed')}</SelectItem>
                                <SelectItem value="variable">{t('repeater.unitVariable')}</SelectItem>
                            </SelectContent>
                        </Select>
                        {unitMode === 'fixed' && (
                            <Input
                                required
                                aria-label={t('repeater.unitFor', { name: field.label })}
                                maxLength={50}
                                placeholder={t('unitExample')}
                                value={field.unit ?? ''}
                                onChange={(e) => patch({ unit: e.target.value })}
                            />
                        )}
                    </div>
                )}
            </PropertyDetails>
            {field.type === 'catalog' && (
                <CatalogSelect
                    value={field.catalog_id}
                    change={(catalog_id) => patch({ catalog_id, catalog: undefined })}
                />
            )}
            {field.type === 'select' && (
                <PropertyOptions>
                    <Textarea
                        required
                        aria-label={t('repeater.options')}
                        placeholder={t('repeater.options')}
                        value={field.options?.join('\n') ?? ''}
                        onChange={(e) => patch({ options: e.target.value.split('\n') })}
                    />
                </PropertyOptions>
            )}
            {field.type === 'formula' && (
                <>
                    <FormulaEditor
                        fields={fields}
                        value={field.expression ?? ''}
                        onChange={(expression) => patch({ expression, instructions: undefined })}
                    />
                    <PropertyFormat
                        compact
                        unit={field.unit ?? ''}
                        onUnit={(unit) => patch({ unit })}
                        decimals={field.decimal_places ?? 2}
                        onDecimals={(decimal_places) => patch({ decimal_places })}
                    />
                </>
            )}
            <div className="flex items-center justify-end gap-2">
                {existing && (
                    <Button
                        type="button"
                        variant="ghost"
                        className="mr-auto text-destructive"
                        size="icon"
                        aria-label={t('delete')}
                        onClick={() => update(fields.filter((f) => f !== initial))}
                    >
                        <Trash2 />
                    </Button>
                )}
                <Button type="button" variant="ghost" onClick={cancel}>
                    {t('cancel')}
                </Button>
                <Button type="submit" disabled={!valid}>
                    {t('repeater.apply')}
                </Button>
            </div>
        </form>
    );
}
function fieldKey(field: RepeaterField, used: Set<string>) {
    if (!field.key.startsWith('-')) return field.key;
    const slug = field.label
        .normalize('NFKD')
        .toLowerCase()
        .replace(/\p{M}/gu, '')
        .replace(/[^a-z0-9]+/g, '_')
        .replace(/^_+|_+$/g, '')
        .slice(0, 36);
    const base = slug ? `f_${slug}` : `f_${field.key.slice(1)}`;
    let key = base;
    let suffix = 2;
    while (used.has(key)) key = `${base}_${suffix++}`;
    return key;
}

function fieldData(fields: RepeaterField[]) {
    return fields.map((field) => {
        const base = { key: field.key, label: field.label, type: field.type };
        if (field.type === 'formula')
            return {
                ...base,
                expression: field.expression,
                unit: field.unit?.trim() || null,
                decimal_places: field.decimal_places ?? 2,
            };
        if (field.type === 'number' && field.variable_unit) return { ...base, variable_unit: true };
        if (field.type === 'number' && field.unit?.trim()) return { ...base, unit: field.unit.trim() };
        if (field.type === 'catalog') return { ...base, catalog_id: field.catalog_id };
        if (field.type === 'select') return { ...base, options: field.options?.map((o) => o.trim()).filter(Boolean) };
        return base;
    });
}

function previewFields(fields: RepeaterField[], mode: RepeaterPreview['mode']) {
    return mode === 'first' || mode === 'last' ? fields : fields.filter(numericField);
}

function PreviewSettings({
    fields,
    preview,
    onChange,
}: {
    fields: RepeaterField[];
    preview: RepeaterPreview;
    onChange: (next: RepeaterPreview) => void;
}) {
    const { t } = useTranslation('collections');
    const id = useId();
    const { mode } = preview;
    const needsField = mode !== 'compact' && mode !== 'count';
    const options = previewFields(fields, mode);
    const selected = options.find((f) => f.key === preview.field);
    return (
        <div className="grid min-w-0 grid-cols-[auto_minmax(0,1fr)] items-center gap-2">
            <Label htmlFor={id}>{t('repeater.display')}</Label>
            <Select
                value={mode}
                onValueChange={(next) => {
                    if (!next) return;
                    if (next === 'compact' || next === 'count') return onChange({ mode: next });
                    const candidates = previewFields(fields, next);
                    const field = candidates.find((f) => f.key === preview.field) ?? candidates[0];
                    onChange({
                        ...preview,
                        mode: next,
                        field: field?.key,
                        unit: field?.key === preview.field ? preview.unit : null,
                    });
                }}
            >
                <SelectTrigger
                    id={id}
                    className="min-w-0 w-full justify-end border-transparent bg-transparent shadow-none"
                >
                    <SelectValue className="block truncate text-right">{t(`repeater.${mode}`)}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                    {previewModes.map((m) => (
                        <SelectItem key={m} value={m}>
                            {t(`repeater.${m}`)}
                        </SelectItem>
                    ))}
                </SelectContent>
            </Select>
            {needsField && (
                <>
                    <Label htmlFor={`${id}-field`}>{t('repeater.source')}</Label>
                    <Select
                        value={selected?.key ?? null}
                        onValueChange={(key) => {
                            if (key) onChange({ ...preview, field: key, unit: null });
                        }}
                    >
                        <SelectTrigger
                            id={`${id}-field`}
                            className="min-w-0 w-full justify-end border-transparent bg-transparent shadow-none"
                        >
                            <SelectValue className="block truncate text-right">
                                {selected?.label || t('noSelection')}
                            </SelectValue>
                        </SelectTrigger>
                        <SelectContent>
                            {options.map((f) => (
                                <SelectItem key={f.key} value={f.key}>
                                    {f.label}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                    {!options.length && (
                        <p className="col-span-full text-xs text-muted-foreground">{t('repeater.addSource')}</p>
                    )}
                    {selected && numericField(selected) && (
                        <>
                            <Label htmlFor={`${id}-unit`}>{t('repeater.unit')}</Label>
                            <Input
                                className="text-right"
                                id={`${id}-unit`}
                                maxLength={50}
                                value={preview.unit ?? selected.unit ?? ''}
                                onChange={(event) => onChange({ ...preview, unit: event.target.value })}
                            />
                        </>
                    )}
                    <div className="col-span-full flex min-h-10 items-center justify-between gap-2 pr-2">
                        <Label htmlFor={`${id}-count`}>{t('repeater.showCount')}</Label>
                        <Checkbox
                            className="size-5 rounded-full"
                            id={`${id}-count`}
                            checked={preview.show_count ?? true}
                            onCheckedChange={(show_count) => onChange({ ...preview, show_count })}
                        />
                    </div>
                </>
            )}
        </div>
    );
}

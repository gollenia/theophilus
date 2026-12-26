import { Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { CatalogSelect } from '@/components/catalogs/CatalogPicker';
import { Button } from '@/components/ui/button';
import { ColorPicker } from '@/components/ui/color-picker';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { FormulaEditor } from './FormulaEditor';
import {
    MultipleSelection,
    PropertyCalendar,
    PropertyDetails,
    PropertyFormat,
    PropertyOptions,
} from './PropertySections';
import { useRepeaterSettings } from './RepeaterFields';
import type { RepeaterField, RepeaterPreview } from './repeater';
import type { CollectionEntry, CollectionProperty } from './types';

type Option = {
    id?: number;
    label: string;
    color: string | null;
    status_group?: 'todo' | 'in_progress' | 'done' | null;
    is_default?: boolean;
};
export type PropertyUpdate = {
    name: string;
    options?: Option[];
    catalog_id?: string;
    multiple?: boolean;
    fields?: RepeaterField[];
    preview?: RepeaterPreview;
    expression?: string;
    decimal_places?: number;
    unit?: string | null;
    show_in_calendar?: boolean;
};

export function EditPropertyForm({
    property,
    entries,
    onCancel,
    onSave,
    onDelete,
    properties,
    error,
}: {
    onDelete: (property: CollectionProperty) => void;
    properties: CollectionProperty[];
    error?: string | null;
    property: CollectionProperty;
    entries: CollectionEntry[];
    onCancel: () => void;
    onSave: (property: CollectionProperty, changes: PropertyUpdate) => void;
}) {
    const { t: tView } = useTranslation('collections');

    const [multiple, setMultiple] = useState(
        property.type === 'multi_select' || (property.configuration?.multiple ?? property.type === 'relation'),
    );
    const [catalog, setCatalog] = useState(property.configuration?.catalog_id ?? '');
    const repeater = useRepeaterSettings(property, entries);
    const [showInCalendar, setShowInCalendar] = useState(property.configuration?.show_in_calendar ?? false);
    const [decimalPlaces, setDecimalPlaces] = useState(property.configuration?.decimal_places ?? 0);
    const [unit, setUnit] = useState(property.configuration?.unit ?? '');
    const [expression, setExpression] = useState(property.formula?.expression ?? '');
    const [name, setName] = useState(property.name);
    const [options, setOptions] = useState<Option[]>(() =>
        property.options.map((option) => ({
            id: option.id,
            label: option.label,
            color: option.color ?? null,
            ...(property.type === 'status'
                ? { status_group: option.status_group ?? 'todo', is_default: option.is_default ?? false }
                : {}),
        })),
    );
    if (repeater.editor) return repeater.editor;
    const hasOptions = property.type === 'select' || property.type === 'multi_select' || property.type === 'status';
    return (
        <div className="flex min-w-0 flex-col gap-3">
            <form
                id="edit-property-form"
                className="grid grid-cols-1 gap-3"
                onSubmit={(event) => {
                    event.preventDefault();
                    if (
                        !name.trim() ||
                        (property.type === 'catalog' && !catalog) ||
                        (property.type === 'repeater' && !repeater.valid) ||
                        (hasOptions && options.some((option) => !option.label.trim()))
                    )
                        return;
                    onSave(property, {
                        name,
                        ...(['catalog', 'select', 'multi_select', 'relation'].includes(property.type)
                            ? { multiple }
                            : {}),
                        ...(property.type === 'catalog' ? { catalog_id: catalog } : {}),
                        ...(property.type === 'repeater' ? repeater.data : {}),
                        options: hasOptions ? options : undefined,
                        expression: property.type === 'formula' ? expression : undefined,
                        decimal_places: property.type === 'number' ? decimalPlaces : undefined,
                        unit:
                            property.type === 'number' || property.type === 'formula' ? unit.trim() || null : undefined,
                        show_in_calendar: property.type === 'date' ? showInCalendar : undefined,
                    });
                }}
            >
                <PropertyDetails title={tView('editProperty')}>
                    <Label htmlFor="property-name">{tView('name')}</Label>
                    <Input
                        className="bg-card"
                        id="property-name"
                        value={name}
                        onChange={(event) => setName(event.target.value)}
                    />
                    <p className="text-sm text-muted-foreground">
                        {tView('type')} {tView(`types.${property.type === 'multi_select' ? 'select' : property.type}`)}
                    </p>
                    {['catalog', 'select', 'multi_select', 'relation'].includes(property.type) && (
                        <MultipleSelection checked={multiple} onChange={setMultiple} />
                    )}
                </PropertyDetails>
                {property.type === 'catalog' && <CatalogSelect value={catalog} change={setCatalog} />}
                {property.type === 'repeater' && repeater.overview}
                {property.type === 'date' && <PropertyCalendar checked={showInCalendar} onChange={setShowInCalendar} />}
                {property.type === 'number' && (
                    <PropertyFormat
                        unit={unit}
                        onUnit={setUnit}
                        decimals={decimalPlaces}
                        onDecimals={setDecimalPlaces}
                    />
                )}
                {property.type === 'formula' && (
                    <>
                        <FormulaEditor value={expression} onChange={setExpression} properties={properties} />
                        <PropertyFormat compact unit={unit} onUnit={setUnit} />
                    </>
                )}
                {hasOptions && (
                    <PropertyOptions>
                        <p className="text-sm">{tView('optionsHint')}</p>
                        {property.type === 'status' && (
                            <label className="flex items-center gap-2 text-sm">
                                <input
                                    type="radio"
                                    name="status-default"
                                    checked={!options.some((option) => option.is_default)}
                                    onChange={() =>
                                        setOptions(options.map((option) => ({ ...option, is_default: false })))
                                    }
                                />
                                {tView('noDefault')}
                            </label>
                        )}
                        {options.map((option, index) => (
                            <div className="grid grid-cols-1 gap-2" key={option.id ?? `new-${index}`}>
                                <div className="flex gap-2">
                                    <ColorPicker
                                        label={tView('optionColor', { name: option.label || tView('option') })}
                                        value={option.color}
                                        onChange={(color) =>
                                            setOptions(
                                                options.map((item, i) => (i === index ? { ...item, color } : item)),
                                            )
                                        }
                                    />
                                    <Input
                                        aria-label={tView('optionName')}
                                        value={option.label}
                                        onChange={(event) =>
                                            setOptions(
                                                options.map((item, i) =>
                                                    i === index ? { ...item, label: event.target.value } : item,
                                                ),
                                            )
                                        }
                                    />
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        onClick={() => setOptions(options.filter((_, i) => i !== index))}
                                    >
                                        {tView('delete')}
                                    </Button>
                                </div>
                                {property.type === 'status' && (
                                    <div className="flex flex-wrap items-center gap-3 text-sm">
                                        <select
                                            aria-label={tView('optionGroup', {
                                                name: option.label || tView('status'),
                                            })}
                                            value={option.status_group ?? 'todo'}
                                            className="rounded-md border bg-background px-2 py-1"
                                            onChange={(event) =>
                                                setOptions(
                                                    options.map((item, i) =>
                                                        i === index
                                                            ? {
                                                                  ...item,
                                                                  status_group: event.target.value as
                                                                      | 'todo'
                                                                      | 'in_progress'
                                                                      | 'done',
                                                              }
                                                            : item,
                                                    ),
                                                )
                                            }
                                        >
                                            <option value="todo">{tView('todo')}</option>
                                            <option value="in_progress">{tView('inProgress')}</option>
                                            <option value="done">{tView('completed')}</option>
                                        </select>
                                        <label className="flex items-center gap-1">
                                            <input
                                                type="radio"
                                                name="status-default"
                                                checked={option.is_default ?? false}
                                                onChange={() =>
                                                    setOptions(
                                                        options.map((item, i) => ({
                                                            ...item,
                                                            is_default: i === index,
                                                        })),
                                                    )
                                                }
                                            />{' '}
                                            {tView('default')}
                                        </label>
                                    </div>
                                )}
                            </div>
                        ))}
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() =>
                                setOptions([
                                    ...options,
                                    {
                                        label: '',
                                        color: null,
                                        ...(property.type === 'status'
                                            ? { status_group: 'todo' as const, is_default: false }
                                            : {}),
                                    },
                                ])
                            }
                        >
                            {tView('addOption')}
                        </Button>
                    </PropertyOptions>
                )}
                {error && (
                    <p role="alert" className="text-sm text-destructive">
                        {error}
                    </p>
                )}
            </form>
            <div className="flex flex-wrap items-center justify-end gap-2">
                {property.id !== 0 && (
                    <Button
                        type="button"
                        className="mr-auto text-destructive"
                        variant="ghost"
                        size="icon"
                        aria-label={tView('deleteProperty')}
                        onClick={() => onDelete(property)}
                    >
                        <Trash2 />
                    </Button>
                )}
                <Button type="button" variant="ghost" onClick={onCancel}>
                    {tView('cancel')}
                </Button>
                <Button
                    type="submit"
                    form="edit-property-form"
                    disabled={
                        !name.trim() ||
                        (property.type === 'catalog' && !catalog) ||
                        (property.type === 'repeater' && !repeater.valid) ||
                        (hasOptions && options.some((option) => !option.label.trim()))
                    }
                >
                    {tView('save')}
                </Button>
            </div>
        </div>
    );
}

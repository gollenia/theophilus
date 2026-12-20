import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { ColorPicker } from '@/components/ui/color-picker';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { CalendarPropertySwitch } from './CalendarPropertySwitch';
import { DecimalPlacesSelect } from './DecimalPlacesSelect';
import { FormulaEditor } from './FormulaEditor';
import type { CollectionProperty } from './types';
import { UnitInput } from './UnitInput';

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
    expression?: string;
    decimal_places?: number;
    unit?: string | null;
    show_in_calendar?: boolean;
};

export function EditPropertyDialog({
    open,
    property,
    onOpenChange,
    onSave,
    onDelete,
    properties,
    error,
}: {
    onDelete: (property: CollectionProperty) => void;
    properties: CollectionProperty[];
    error?: string | null;
    open: boolean;
    property: CollectionProperty | null;
    onOpenChange: (open: boolean) => void;
    onSave: (property: CollectionProperty, changes: PropertyUpdate) => void;
}) {
    const [showInCalendar, setShowInCalendar] = useState(false);
    const [decimalPlaces, setDecimalPlaces] = useState(0);
    const [unit, setUnit] = useState('');
    const [expression, setExpression] = useState('');
    const [name, setName] = useState('');
    const [options, setOptions] = useState<Option[]>([]);
    useEffect(() => {
        setShowInCalendar(property?.configuration?.show_in_calendar ?? false);
        setDecimalPlaces(property?.configuration?.decimal_places ?? 0);
        setUnit(property?.configuration?.unit ?? '');
        setExpression(property?.formula?.expression ?? '');
        setName(property?.name ?? '');
        setOptions(
            property?.options.map((option) => ({
                id: option.id,
                label: option.label,
                color: option.color ?? null,
                ...(property.type === 'status'
                    ? { status_group: option.status_group ?? 'todo', is_default: option.is_default ?? false }
                    : {}),
            })) ?? [],
        );
    }, [property]);
    if (!property) return null;
    const hasOptions = property.type === 'select' || property.type === 'multi_select' || property.type === 'status';
    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="max-h-[85vh] overflow-y-auto">
                <DialogHeader>
                    <DialogTitle>Eigenschaft bearbeiten</DialogTitle>
                </DialogHeader>
                <form
                    id="edit-property-form"
                    className="grid gap-2"
                    onSubmit={(event) => {
                        event.preventDefault();
                        if (!name.trim() || (hasOptions && options.some((option) => !option.label.trim()))) return;
                        onSave(property, {
                            name,
                            options: hasOptions ? options : undefined,
                            expression: property.type === 'formula' ? expression : undefined,
                            decimal_places: property.type === 'number' ? decimalPlaces : undefined,
                            unit:
                                property.type === 'number' || property.type === 'formula'
                                    ? unit.trim() || null
                                    : undefined,
                            show_in_calendar: property.type === 'date' ? showInCalendar : undefined,
                        });
                    }}
                >
                    <Label htmlFor="property-name">Name</Label>
                    <Input id="property-name" value={name} onChange={(event) => setName(event.target.value)} />
                    <p className="text-sm text-muted-foreground">Typ: {property.type}</p>
                    {property.type === 'date' && (
                        <CalendarPropertySwitch checked={showInCalendar} onChange={setShowInCalendar} />
                    )}
                    {property.type === 'number' && (
                        <DecimalPlacesSelect value={decimalPlaces} onChange={setDecimalPlaces} />
                    )}
                    {(property.type === 'number' || property.type === 'formula') && (
                        <UnitInput value={unit} onChange={setUnit} />
                    )}
                    {property.type === 'formula' && (
                        <FormulaEditor
                            value={expression}
                            onChange={setExpression}
                            properties={properties}
                            error={error}
                        />
                    )}
                    {hasOptions && (
                        <>
                            <p className="text-sm">Optionen (gelöschte Optionen werden aus allen Einträgen entfernt)</p>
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
                                    Kein Standard
                                </label>
                            )}
                            {options.map((option, index) => (
                                <div className="grid gap-2" key={option.id ?? `new-${index}`}>
                                    <div className="flex gap-2">
                                        <ColorPicker
                                            label={`Farbe für ${option.label || 'Option'}`}
                                            value={option.color}
                                            onChange={(color) =>
                                                setOptions(
                                                    options.map((item, i) => (i === index ? { ...item, color } : item)),
                                                )
                                            }
                                        />
                                        <Input
                                            aria-label="Optionsname"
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
                                            Löschen
                                        </Button>
                                    </div>
                                    {property.type === 'status' && (
                                        <div className="flex items-center gap-3 text-sm">
                                            <select
                                                aria-label={`Gruppe für ${option.label || 'Status'}`}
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
                                                <option value="todo">To-do</option>
                                                <option value="in_progress">In Bearbeitung</option>
                                                <option value="done">Abgeschlossen</option>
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
                                                Standard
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
                                Option hinzufügen
                            </Button>
                        </>
                    )}
                    {error && property.type !== 'formula' && (
                        <p role="alert" className="text-sm text-destructive">
                            {error}
                        </p>
                    )}
                </form>
                <DialogFooter>
                    {property.id !== 0 && (
                        <Button type="button" variant="destructive" onClick={() => onDelete(property)}>
                            Property löschen
                        </Button>
                    )}
                    <Button
                        type="submit"
                        form="edit-property-form"
                        disabled={!name.trim() || (hasOptions && options.some((option) => !option.label.trim()))}
                    >
                        Speichern
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}

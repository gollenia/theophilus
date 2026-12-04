import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { DecimalPlacesSelect } from './DecimalPlacesSelect';
import { FormulaEditor } from './FormulaEditor';
import type { CollectionProperty } from './types';
import { UnitInput } from './UnitInput';

type Option = { id?: number; label: string; color: string | null };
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
    onSave: (
        property: CollectionProperty,
        name: string,
        options?: Option[],
        expression?: string,
        decimalPlaces?: number,
        unit?: string | null,
    ) => void;
}) {
    const [decimalPlaces, setDecimalPlaces] = useState(0);
    const [unit, setUnit] = useState('');
    const [expression, setExpression] = useState('');
    const [name, setName] = useState('');
    const [options, setOptions] = useState<Option[]>([]);
    useEffect(() => {
        setDecimalPlaces(property?.configuration?.decimal_places ?? 0);
        setUnit(property?.configuration?.unit ?? '');
        setExpression(property?.formula?.expression ?? '');
        setName(property?.name ?? '');
        setOptions(
            property?.options.map((option) => ({ id: option.id, label: option.label, color: option.color ?? null })) ??
                [],
        );
    }, [property]);
    if (!property) return null;
    const hasOptions = property.type === 'select' || property.type === 'multi_select';
    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>Eigenschaft bearbeiten</DialogTitle>
                </DialogHeader>
                <div className="grid gap-2">
                    <Label htmlFor="property-name">Name</Label>
                    <Input id="property-name" value={name} onChange={(event) => setName(event.target.value)} />
                    <p className="text-sm text-muted-foreground">Typ: {property.type}</p>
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
                            {options.map((option, index) => (
                                <div className="flex gap-2" key={option.id ?? `new-${index}`}>
                                    <input
                                        aria-label={`Farbe für ${option.label || 'Option'}`}
                                        type="color"
                                        value={option.color ?? '#94a3b8'}
                                        onChange={(event) =>
                                            setOptions(
                                                options.map((item, i) =>
                                                    i === index ? { ...item, color: event.target.value } : item,
                                                ),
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
                            ))}
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => setOptions([...options, { label: '', color: null }])}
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
                </div>
                <DialogFooter>
                    {property.id !== 0 && (
                        <Button type="button" variant="destructive" onClick={() => onDelete(property)}>
                            Property löschen
                        </Button>
                    )}
                    <Button
                        disabled={!name.trim() || (hasOptions && options.some((option) => !option.label.trim()))}
                        onClick={() =>
                            onSave(
                                property,
                                name,
                                hasOptions ? options : undefined,
                                property.type === 'formula' ? expression : undefined,
                                property.type === 'number' ? decimalPlaces : undefined,
                                property.type === 'number' || property.type === 'formula'
                                    ? unit.trim() || null
                                    : undefined,
                            )
                        }
                    >
                        Speichern
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}

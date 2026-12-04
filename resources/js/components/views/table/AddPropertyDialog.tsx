import { Plus, X } from 'lucide-react';
import { type FormEvent, useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { DecimalPlacesSelect } from './DecimalPlacesSelect';
import { FormulaEditor } from './FormulaEditor';
import { propertyTypes } from './propertyTypes';
import type { CollectionProperty, PropertyType } from './types';
import { UnitInput } from './UnitInput';

export function AddPropertyDialog({
    open,
    onOpenChange,
    onSubmit,
    properties,
    error,
}: {
    properties: CollectionProperty[];
    error?: string | null;
    open: boolean;
    onOpenChange: (open: boolean) => void;
    onSubmit: (data: {
        name: string;
        type: PropertyType;
        options: string[];
        option_colors: (string | null)[];
        expression?: string;
        decimal_places?: number;
        unit?: string | null;
    }) => void;
}) {
    const [decimalPlaces, setDecimalPlaces] = useState(0);
    const [unit, setUnit] = useState('');
    const [expression, setExpression] = useState('');
    const [name, setName] = useState('');
    const [type, setType] = useState<PropertyType>('text');
    const nextOptionId = useRef(1);
    const [options, setOptions] = useState([{ id: 0, label: '', color: null as string | null }]);
    useEffect(() => {
        if (open) {
            setName('');
            setType('text');
            setDecimalPlaces(0);
            setUnit('');
            setExpression('');
            setOptions([{ id: nextOptionId.current++, label: '', color: null }]);
        }
    }, [open]);
    function submit(event: FormEvent): void {
        event.preventDefault();
        const filled =
            type === 'select' || type === 'multi_select' ? options.filter((option) => option.label.trim()) : [];
        onSubmit({
            name,
            type,
            options: filled.map((option) => option.label.trim()),
            option_colors: filled.map((option) => option.color),
            ...(type === 'formula' ? { expression } : {}),
            ...(type === 'number' ? { decimal_places: decimalPlaces } : {}),
            ...(type === 'number' || type === 'formula' ? { unit: unit.trim() || null } : {}),
        });
    }
    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>Property hinzufügen</DialogTitle>
                </DialogHeader>
                <form className="grid gap-4" onSubmit={submit}>
                    <Input
                        autoFocus
                        placeholder="Name"
                        value={name}
                        onChange={(event) => setName(event.target.value)}
                    />
                    <Select
                        items={Object.fromEntries(
                            Object.entries(propertyTypes).map(([key, item]) => [key, item.label]),
                        )}
                        value={type}
                        onValueChange={(value) => {
                            if (value !== null) setType(value as PropertyType);
                        }}
                    >
                        <SelectTrigger className="w-full">
                            <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                            {(
                                Object.entries(propertyTypes) as [PropertyType, (typeof propertyTypes)[PropertyType]][]
                            ).map(([propertyType, { label, icon: Icon }]) => (
                                <SelectItem key={propertyType} value={propertyType}>
                                    <span className="flex items-center gap-2">
                                        <Icon aria-hidden="true" className="size-4" />
                                        {label}
                                    </span>
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                    {type === 'number' && <DecimalPlacesSelect value={decimalPlaces} onChange={setDecimalPlaces} />}
                    {(type === 'number' || type === 'formula') && <UnitInput value={unit} onChange={setUnit} />}
                    {type === 'formula' && (
                        <FormulaEditor
                            value={expression}
                            onChange={setExpression}
                            properties={properties}
                            error={error}
                        />
                    )}
                    {(type === 'select' || type === 'multi_select') && (
                        <div className="grid gap-2">
                            {options.map((option, index) => (
                                <div className="flex gap-2" key={option.id}>
                                    <input
                                        type="color"
                                        aria-label={`Farbe für ${option.label || 'Option'}`}
                                        value={option.color ?? '#94a3b8'}
                                        onChange={(event) =>
                                            setOptions(
                                                options.map((item, itemIndex) =>
                                                    itemIndex === index ? { ...item, color: event.target.value } : item,
                                                ),
                                            )
                                        }
                                    />
                                    <Input
                                        placeholder="Option"
                                        value={option.label}
                                        onChange={(event) =>
                                            setOptions(
                                                options.map((item, itemIndex) =>
                                                    itemIndex === index ? { ...item, label: event.target.value } : item,
                                                ),
                                            )
                                        }
                                    />
                                    {options.length > 1 && (
                                        <Button
                                            size="icon-sm"
                                            type="button"
                                            variant="ghost"
                                            onClick={() =>
                                                setOptions(options.filter((_, itemIndex) => itemIndex !== index))
                                            }
                                        >
                                            <X />
                                        </Button>
                                    )}
                                </div>
                            ))}
                            <Button
                                size="sm"
                                type="button"
                                variant="outline"
                                onClick={() =>
                                    setOptions([...options, { id: nextOptionId.current++, label: '', color: null }])
                                }
                            >
                                <Plus />
                                Option
                            </Button>
                        </div>
                    )}
                    {error && type !== 'formula' && (
                        <p role="alert" className="text-sm text-destructive">
                            {error}
                        </p>
                    )}
                    <DialogFooter>
                        <Button type="submit">Hinzufügen</Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}

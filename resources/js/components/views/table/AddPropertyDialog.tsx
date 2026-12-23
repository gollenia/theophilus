import { ChevronsUpDown, Plus, X } from 'lucide-react';
import { type FormEvent, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { ColorPicker } from '@/components/ui/color-picker';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command';
import { Input } from '@/components/ui/input';
import { Popover, PopoverContent, PopoverTitle, PopoverTrigger } from '@/components/ui/popover';
import { CalendarPropertySwitch } from './CalendarPropertySwitch';
import { DecimalPlacesSelect } from './DecimalPlacesSelect';
import { FormulaEditor } from './FormulaEditor';
import { propertyTypes } from './propertyTypes';
import { fieldData, RepeaterFields } from './RepeaterFields';
import { newField, type RepeaterField } from './repeater';
import type { CollectionProperty, PropertyType } from './types';
import { UnitInput } from './UnitInput';

export function AddPropertyDialog({
    open,
    onOpenChange,
    onSubmit,
    properties,
    error,
    anchor,
}: {
    anchor: HTMLElement | null;
    properties: CollectionProperty[];
    error?: string | null;
    open: boolean;
    onOpenChange: (open: boolean) => void;
    onSubmit: (data: {
        name: string;
        type: PropertyType;
        options: string[];
        option_colors: (string | null)[];
        fields?: RepeaterField[];
        expression?: string;
        show_in_calendar?: boolean;
        decimal_places?: number;
        unit?: string | null;
    }) => void;
}) {
    const { t: tView } = useTranslation('collections');

    const [fields, setFields] = useState<RepeaterField[]>([]);
    const [showInCalendar, setShowInCalendar] = useState(false);
    const [decimalPlaces, setDecimalPlaces] = useState(0);
    const [unit, setUnit] = useState('');
    const [expression, setExpression] = useState('');
    const [name, setName] = useState('');
    const [type, setType] = useState<PropertyType>('text');
    const [typeOpen, setTypeOpen] = useState(false);
    const TypeIcon = propertyTypes[type].icon;
    const nextOptionId = useRef(1);
    const [options, setOptions] = useState([{ id: 0, label: '', color: null as string | null }]);
    useEffect(() => {
        if (open) {
            setName('');
            setType('text');
            setTypeOpen(false);
            setFields([newField()]);
            setShowInCalendar(false);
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
            ...(type === 'repeater' ? { fields: fieldData(fields) } : {}),
            options: filled.map((option) => option.label.trim()),
            option_colors: filled.map((option) => option.color),
            ...(type === 'date' ? { show_in_calendar: showInCalendar } : {}),
            ...(type === 'formula' ? { expression } : {}),
            ...(type === 'number' ? { decimal_places: decimalPlaces } : {}),
            ...(type === 'number' || type === 'formula' ? { unit: unit.trim() || null } : {}),
        });
    }
    return (
        <Popover open={open} onOpenChange={onOpenChange}>
            <PopoverContent
                anchor={anchor}
                align="start"
                className="w-80 max-w-[calc(100vw-1rem)] max-h-[min(80vh,var(--available-height))] overflow-y-auto"
            >
                <PopoverTitle>{tView('addProperty')}</PopoverTitle>
                <form className="grid gap-4" onSubmit={submit}>
                    <Input
                        autoFocus
                        placeholder={tView('name')}
                        value={name}
                        onChange={(event) => setName(event.target.value)}
                    />
                    <Popover open={typeOpen} onOpenChange={setTypeOpen}>
                        <PopoverTrigger
                            render={
                                <Button
                                    type="button"
                                    variant="outline"
                                    role="combobox"
                                    aria-label={tView('propertyType')}
                                    aria-expanded={typeOpen}
                                    className="w-full justify-between"
                                >
                                    <span className="flex items-center gap-2">
                                        <TypeIcon aria-hidden="true" className="size-4" />
                                        {tView(`types.${type}`)}
                                    </span>
                                    <ChevronsUpDown aria-hidden="true" className="size-4 opacity-50" />
                                </Button>
                            }
                        />
                        <PopoverContent align="start" className="w-72 gap-0 p-0">
                            <Command>
                                <CommandInput
                                    placeholder={tView('typePlaceholder')}
                                    aria-label={tView('searchTypes')}
                                />
                                <CommandList>
                                    <CommandEmpty>{tView('noType')}</CommandEmpty>
                                    <CommandGroup>
                                        {(
                                            Object.entries(propertyTypes) as [
                                                PropertyType,
                                                (typeof propertyTypes)[PropertyType],
                                            ][]
                                        ).map(([propertyType, { icon: Icon }]) => (
                                            <CommandItem
                                                disabled={
                                                    propertyType === 'tags' && properties.some((p) => p.type === 'tags')
                                                }
                                                key={propertyType}
                                                value={`${tView(`types.${propertyType}`)} ${propertyType}`}
                                                onSelect={() => {
                                                    setType(propertyType);
                                                    setTypeOpen(false);
                                                }}
                                                data-checked={type === propertyType}
                                            >
                                                <Icon aria-hidden="true" className="size-4" />
                                                {tView(`types.${propertyType}`)}
                                            </CommandItem>
                                        ))}
                                    </CommandGroup>
                                </CommandList>
                            </Command>
                        </PopoverContent>
                    </Popover>
                    {type === 'repeater' && <RepeaterFields fields={fields} onChange={setFields} />}
                    {type === 'date' && (
                        <CalendarPropertySwitch checked={showInCalendar} onChange={setShowInCalendar} />
                    )}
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
                                    <ColorPicker
                                        label={tView('optionColor', { name: option.label || tView('option') })}
                                        value={option.color}
                                        onChange={(color) =>
                                            setOptions(
                                                options.map((item, itemIndex) =>
                                                    itemIndex === index ? { ...item, color } : item,
                                                ),
                                            )
                                        }
                                    />
                                    <Input
                                        placeholder={tView('option')}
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
                                {tView('option')}
                            </Button>
                        </div>
                    )}
                    {error && type !== 'formula' && (
                        <p role="alert" className="text-sm text-destructive">
                            {error}
                        </p>
                    )}
                    <div className="flex justify-end">
                        <Button type="submit">{tView('add')}</Button>
                    </div>
                </form>
            </PopoverContent>
        </Popover>
    );
}

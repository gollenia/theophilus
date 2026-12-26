import { ChevronsUpDown, Plus, X } from 'lucide-react';
import { type FormEvent, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { CatalogSelect } from '@/components/catalogs/CatalogPicker';
import { Button } from '@/components/ui/button';
import { ColorPicker } from '@/components/ui/color-picker';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { FormulaEditor } from './FormulaEditor';
import {
    MultipleSelection,
    PropertyCalendar,
    PropertyDetails,
    PropertyFormat,
    PropertyOptions,
} from './PropertySections';
import { propertyTypes } from './propertyTypes';
import { useRepeaterSettings } from './RepeaterFields';
import type { RepeaterField, RepeaterPreview } from './repeater';
import type { CollectionProperty, PropertyType } from './types';

export function AddPropertyForm({
    onCancel,
    onSubmit,
    properties,
    error,
}: {
    properties: CollectionProperty[];
    error?: string | null;
    onCancel: () => void;
    onSubmit: (data: {
        name: string;
        type: PropertyType;
        options: string[];
        option_colors: (string | null)[];
        catalog_id?: string;
        multiple?: boolean;
        fields?: RepeaterField[];
        preview?: RepeaterPreview;
        expression?: string;
        show_in_calendar?: boolean;
        decimal_places?: number;
        unit?: string | null;
    }) => void;
}) {
    const { t: tView } = useTranslation('collections');

    const [multiple, setMultiple] = useState(false);
    const [catalog, setCatalog] = useState('');
    const repeater = useRepeaterSettings();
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
    if (repeater.editor) return repeater.editor;
    const invalid = !name.trim() || (type === 'catalog' && !catalog) || (type === 'repeater' && !repeater.valid);
    function submit(event: FormEvent): void {
        event.preventDefault();
        if (invalid) return;
        const filled =
            type === 'select' || type === 'multi_select' ? options.filter((option) => option.label.trim()) : [];
        onSubmit({
            name,
            type,
            ...(['catalog', 'select', 'multi_select', 'relation'].includes(type) ? { multiple } : {}),
            ...(type === 'catalog' ? { catalog_id: catalog } : {}),
            ...(type === 'repeater' ? repeater.data : {}),
            options: filled.map((option) => option.label.trim()),
            option_colors: filled.map((option) => option.color),
            ...(type === 'date' ? { show_in_calendar: showInCalendar } : {}),
            ...(type === 'formula' ? { expression } : {}),
            ...(type === 'number' ? { decimal_places: decimalPlaces } : {}),
            ...(type === 'number' || type === 'formula' ? { unit: unit.trim() || null } : {}),
        });
    }
    return (
        <div className="flex min-w-0 flex-col gap-3">
            <form className="grid grid-cols-1 gap-3" onSubmit={submit}>
                <PropertyDetails title={tView('addProperty')}>
                    <Label htmlFor="new-property-name">{tView('name')}</Label>{' '}
                    <Input
                        autoFocus
                        id="new-property-name"
                        className="bg-card"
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
                                        )
                                            .filter(([key]) => key !== 'multi_select')
                                            .map(([propertyType, { icon: Icon }]) => (
                                                <CommandItem
                                                    disabled={
                                                        propertyType === 'tags' &&
                                                        properties.some((p) => p.type === 'tags')
                                                    }
                                                    key={propertyType}
                                                    value={`${tView(`types.${propertyType}`)} ${propertyType}`}
                                                    onSelect={() => {
                                                        setType(propertyType);
                                                        setMultiple(propertyType === 'relation');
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
                    {['catalog', 'select', 'multi_select', 'relation'].includes(type) && (
                        <MultipleSelection checked={multiple} onChange={setMultiple} />
                    )}
                </PropertyDetails>
                {type === 'catalog' && <CatalogSelect value={catalog} change={setCatalog} />}
                {type === 'repeater' && repeater.overview}
                {type === 'date' && <PropertyCalendar checked={showInCalendar} onChange={setShowInCalendar} />}
                {type === 'number' && (
                    <PropertyFormat
                        unit={unit}
                        onUnit={setUnit}
                        decimals={decimalPlaces}
                        onDecimals={setDecimalPlaces}
                    />
                )}
                {type === 'formula' && (
                    <>
                        <FormulaEditor value={expression} onChange={setExpression} properties={properties} />
                        <PropertyFormat compact unit={unit} onUnit={setUnit} />
                    </>
                )}
                {(type === 'select' || type === 'multi_select') && (
                    <PropertyOptions>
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
                                        aria-label={tView('delete')}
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
                    </PropertyOptions>
                )}
                {error && (
                    <p role="alert" className="text-sm text-destructive">
                        {error}
                    </p>
                )}
                <div className="flex justify-end gap-2">
                    <Button type="button" variant="ghost" onClick={onCancel}>
                        {tView('cancel')}
                    </Button>
                    <Button type="submit" disabled={invalid}>
                        {tView('add')}
                    </Button>
                </div>
            </form>
        </div>
    );
}

import { Filter, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import {
    type CollectionFilterRule,
    type CollectionFilters,
    type FilterOperator,
    filterOperators,
} from './collectionFilters';
import type { CollectionProperty } from './table/types';

const labels: Record<FilterOperator, string> = {
    contains: 'enthält',
    not_contains: 'enthält nicht',
    is: 'ist',
    is_not: 'ist nicht',
    gt: 'größer als',
    gte: 'mindestens',
    lt: 'kleiner als',
    lte: 'höchstens',
    empty: 'ist leer',
    not_empty: 'ist nicht leer',
};

let nextRuleId = 0;
function prepareDraft(filters: CollectionFilters): CollectionFilters {
    return {
        ...filters,
        rules: filters.rules.map((rule) => ({ ...rule, id: rule.id || `${Date.now()}-${++nextRuleId}` })),
    };
}

export function CollectionFilterPopover({
    properties,
    filters,
    onChange,
}: {
    properties: CollectionProperty[];
    filters: CollectionFilters;
    onChange: (filters: CollectionFilters) => void;
}) {
    const [open, setOpen] = useState(false);
    const [draft, setDraft] = useState(() => prepareDraft(filters));
    const fields: CollectionProperty[] = [{ id: 0, name: 'Titel', type: 'text', options: [] }, ...properties];
    const fieldLabels = Object.fromEntries(fields.map((field) => [String(field.id), field.name]));
    const incomplete = draft.rules.some(
        (rule) =>
            !fields.some((field) => field.id === rule.property_id) ||
            (!['empty', 'not_empty'].includes(rule.operator) && !rule.value.trim()),
    );
    function update(index: number, patch: Partial<CollectionFilterRule>) {
        setDraft((current) => ({
            ...current,
            rules: current.rules.map((rule, position) => (position === index ? { ...rule, ...patch } : rule)),
        }));
    }
    return (
        <Popover
            open={open}
            onOpenChange={(next) => {
                if (next) setDraft(prepareDraft(filters));
                setOpen(next);
            }}
        >
            <PopoverTrigger
                render={
                    <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        title="Filter"
                        aria-label={filters.rules.length ? `Filter (${filters.rules.length})` : 'Filter'}
                    >
                        <Filter /> Filter
                        {filters.rules.length > 0 && (
                            <span className="text-xs text-muted-foreground">{filters.rules.length}</span>
                        )}
                    </Button>
                }
            />
            <PopoverContent align="end" className="w-[min(42rem,calc(100vw-2rem))] space-y-3">
                <p className="text-sm font-semibold">Filter</p>
                {draft.rules.length > 1 && (
                    <Select
                        items={{ and: 'Alle Bedingungen', or: 'Mindestens eine Bedingung' }}
                        value={draft.combinator}
                        onValueChange={(value) => {
                            if (value === 'and' || value === 'or')
                                setDraft((current) => ({ ...current, combinator: value }));
                        }}
                    >
                        <SelectTrigger className="w-full" aria-label="Bedingungen verknüpfen">
                            <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="and">Alle Bedingungen</SelectItem>
                            <SelectItem value="or">Mindestens eine Bedingung</SelectItem>
                        </SelectContent>
                    </Select>
                )}
                <div className="max-h-80 space-y-2 overflow-y-auto">
                    {draft.rules.map((rule, index) => {
                        const field = fields.find((item) => item.id === rule.property_id);
                        const choices =
                            field?.type === 'person'
                                ? (field.people ?? []).map((person) => ({ id: person.id, label: person.name }))
                                : (field?.options ?? []);
                        const useChoices =
                            field && ['select', 'status', 'multi_select', 'person', 'boolean'].includes(field.type);
                        const options =
                            field?.type === 'boolean'
                                ? [
                                      { id: 'true', label: 'Ja' },
                                      { id: 'false', label: 'Nein' },
                                  ]
                                : choices;
                        const needsValue = !['empty', 'not_empty'].includes(rule.operator);
                        return (
                            <div
                                key={rule.id}
                                className="grid items-start gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)_auto]"
                            >
                                <Select
                                    items={fieldLabels}
                                    value={String(rule.property_id)}
                                    onValueChange={(value) => {
                                        const selected = fields.find((item) => String(item.id) === value);
                                        if (selected)
                                            update(index, {
                                                property_id: selected.id,
                                                operator: filterOperators(selected.type)[0],
                                                value: '',
                                            });
                                    }}
                                >
                                    <SelectTrigger className="w-full" aria-label="Property">
                                        <SelectValue placeholder="Property auswählen" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {fields.map((item) => (
                                            <SelectItem key={item.id} value={String(item.id)}>
                                                {item.name}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                                <Select
                                    items={labels}
                                    value={rule.operator}
                                    onValueChange={(value) => {
                                        if (
                                            value &&
                                            field &&
                                            filterOperators(field.type).includes(value as FilterOperator)
                                        )
                                            update(index, { operator: value as FilterOperator, value: '' });
                                    }}
                                >
                                    <SelectTrigger className="w-full" aria-label="Bedingung">
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {(field ? filterOperators(field.type) : []).map((operator) => (
                                            <SelectItem key={operator} value={operator}>
                                                {labels[operator]}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                                {!needsValue ? (
                                    <span className="hidden sm:block" />
                                ) : useChoices ? (
                                    <Select
                                        items={Object.fromEntries(options.map((item) => [String(item.id), item.label]))}
                                        value={rule.value || null}
                                        onValueChange={(value) => update(index, { value: value ?? '' })}
                                    >
                                        <SelectTrigger className="w-full" aria-label="Filterwert">
                                            <SelectValue placeholder="Wert auswählen" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            {options.map((item) => (
                                                <SelectItem key={item.id} value={String(item.id)}>
                                                    {item.label}
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                ) : (
                                    <Input
                                        aria-label={field?.type === 'duration' ? 'Filterwert in Minuten' : 'Filterwert'}
                                        type={
                                            field && ['date', 'created_time', 'last_edited_time'].includes(field.type)
                                                ? 'date'
                                                : field &&
                                                    [
                                                        'number',
                                                        'rating',
                                                        'duration',
                                                        'word_count',
                                                        'reading_time',
                                                    ].includes(field.type)
                                                  ? 'number'
                                                  : 'text'
                                        }
                                        step="any"
                                        value={rule.value}
                                        onChange={(event) => update(index, { value: event.target.value })}
                                        placeholder={field?.type === 'duration' ? 'Minuten' : 'Wert'}
                                    />
                                )}
                                <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon-sm"
                                    aria-label="Bedingung entfernen"
                                    onClick={() =>
                                        setDraft((current) => ({
                                            ...current,
                                            rules: current.rules.filter((_, position) => position !== index),
                                        }))
                                    }
                                >
                                    <Trash2 />
                                </Button>
                            </div>
                        );
                    })}
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-3">
                    <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                            const id = `${Date.now()}-${++nextRuleId}`;
                            setDraft((current) => ({
                                ...current,
                                rules: [...current.rules, { id, property_id: 0, operator: 'contains', value: '' }],
                            }));
                        }}
                    >
                        <Plus /> Bedingung hinzufügen
                    </Button>
                    <div className="flex gap-2">
                        <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => setDraft({ combinator: 'and', rules: [] })}
                        >
                            Zurücksetzen
                        </Button>
                        <Button
                            type="button"
                            size="sm"
                            disabled={incomplete}
                            onClick={() => {
                                onChange(draft);
                                setOpen(false);
                            }}
                        >
                            Anwenden
                        </Button>
                    </div>
                </div>
            </PopoverContent>
        </Popover>
    );
}

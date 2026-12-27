import { Filter, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { CatalogPicker } from '@/components/catalogs/CatalogPicker';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import {
    availableOperators,
    type CollectionFilterRule,
    type CollectionFilters,
    type FilterOperator,
    filterFields,
    isSelection,
} from './collectionFilters';

import { FilterSelection } from './FilterSelection';
import { DateEditor } from './table/cells/DateCell';
import type { CollectionEntry, CollectionProperty } from './table/types';

function key(field: ReturnType<typeof filterFields>[number]) {
    return field.nested ? `${field.id}:${field.nested.key}` : String(field.id);
}
let nextRuleId = 0;
function prepareDraft(filters: CollectionFilters): CollectionFilters {
    return {
        ...filters,
        rules: filters.rules.map((rule) => ({ ...rule, id: rule.id || `${Date.now()}-${++nextRuleId}` })),
    };
}

export function CollectionFilterPopover({
    properties,
    entries,
    titleColumnName,
    filters,
    toggle,
    onChange,
}: {
    properties: CollectionProperty[];
    entries?: CollectionEntry[];
    titleColumnName?: string;
    filters: CollectionFilters;
    toggle?: { label: string; checked: boolean; onChange: (checked: boolean) => void };
    onChange: (filters: CollectionFilters) => void;
}) {
    const { t: tView } = useTranslation('collections');

    const labels: Record<FilterOperator, string> = {
        any_of: tView('anyOf'),
        none_of: tView('noneOf'),
        all_of: tView('containsAll'),
        contains: tView('contains'),
        not_contains: tView('notContains'),
        is: tView('is'),
        is_not: tView('isNot'),
        gt: tView('gt'),
        gte: tView('gte'),
        lt: tView('lt'),
        lte: tView('lte'),
        empty: tView('isEmpty'),
        not_empty: tView('notEmpty'),
    };

    const [open, setOpen] = useState(false);
    const [draft, setDraft] = useState(() => prepareDraft(filters));
    const [draftChecked, setDraftChecked] = useState(toggle?.checked ?? false);
    const count = filters.rules.length + (toggle?.checked ? 1 : 0);
    const fields = filterFields([
        { id: 0, name: titleColumnName ?? tView('title'), type: 'text', options: [] },
        ...properties,
    ]);
    const fieldLabels = Object.fromEntries(fields.map((field) => [key(field), field.name]));
    const incomplete = draft.rules.some(
        (rule) =>
            !fields.some((field) => field.id === rule.property_id && field.nested?.key === rule.field) ||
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
                if (next) {
                    setDraft(prepareDraft(filters));
                    setDraftChecked(toggle?.checked ?? false);
                }
                setOpen(next);
            }}
        >
            <PopoverTrigger
                render={
                    <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        title={tView('filter')}
                        aria-label={count ? tView('filtersCount', { count }) : tView('filter')}
                    >
                        <Filter />
                        {count > 0 && <span className="text-xs text-muted-foreground">{count}</span>}
                    </Button>
                }
            />
            <PopoverContent align="end" className="w-[min(42rem,calc(100vw-2rem))] space-y-3">
                <p className="text-sm font-semibold">{tView('filter')}</p>
                {toggle && (
                    <Label>
                        <Checkbox checked={draftChecked} onCheckedChange={setDraftChecked} />
                        {toggle.label}
                    </Label>
                )}
                {draft.rules.length > 1 && (
                    <Select
                        modal={false}
                        items={{ and: tView('allConditions'), or: tView('anyCondition') }}
                        value={draft.combinator}
                        onValueChange={(value) => {
                            if (value === 'and' || value === 'or')
                                setDraft((current) => ({ ...current, combinator: value }));
                        }}
                    >
                        <SelectTrigger className="w-full" aria-label={tView('combine')}>
                            <SelectValue />
                        </SelectTrigger>
                        <SelectContent alignItemWithTrigger={false}>
                            <SelectItem value="and">{tView('allConditions')}</SelectItem>
                            <SelectItem value="or">{tView('anyCondition')}</SelectItem>
                        </SelectContent>
                    </Select>
                )}
                <div className="max-h-80 space-y-2 overflow-y-auto">
                    {draft.rules.map((rule, index) => {
                        const field = fields.find(
                            (item) => item.id === rule.property_id && item.nested?.key === rule.field,
                        );
                        const choices =
                            field?.nested?.options?.map((label) => ({ id: label, label })) ??
                            (field?.type === 'person'
                                ? (field.people ?? []).map((person) => ({ id: person.id, label: person.name }))
                                : (field?.options ?? []));
                        const useChoices =
                            field && ['select', 'status', 'multi_select', 'person', 'boolean'].includes(field.type);
                        const options =
                            field?.type === 'boolean'
                                ? [
                                      { id: 'true', label: tView('yes') },
                                      { id: 'false', label: tView('no') },
                                  ]
                                : choices;
                        const needsValue = !['empty', 'not_empty'].includes(rule.operator);
                        return (
                            <div
                                key={rule.id}
                                className="grid items-start gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)_auto]"
                            >
                                <Select
                                    modal={false}
                                    items={fieldLabels}
                                    value={field ? key(field) : null}
                                    onValueChange={(value) => {
                                        const selected = fields.find((item) => key(item) === value);
                                        if (selected)
                                            update(index, {
                                                property_id: selected.id,
                                                field: selected.nested?.key,
                                                type: undefined,
                                                operator:
                                                    selected.type === 'text' && selected.catalog
                                                        ? 'is'
                                                        : availableOperators(selected)[0],
                                                value: '',
                                            });
                                    }}
                                >
                                    <SelectTrigger className="w-full" aria-label={tView('property')}>
                                        <SelectValue placeholder={tView('selectProperty')} />
                                    </SelectTrigger>
                                    <SelectContent alignItemWithTrigger={false}>
                                        {fields.map((item) => (
                                            <SelectItem key={key(item)} value={key(item)}>
                                                {item.name}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                                <Select
                                    modal={false}
                                    items={labels}
                                    value={rule.operator}
                                    onValueChange={(value) => {
                                        if (
                                            value &&
                                            field &&
                                            availableOperators(field, rule.operator).includes(value as FilterOperator)
                                        )
                                            update(index, {
                                                operator: value as FilterOperator,
                                                value:
                                                    isSelection(rule.operator) && isSelection(value as FilterOperator)
                                                        ? rule.value
                                                        : '',
                                            });
                                    }}
                                >
                                    <SelectTrigger className="w-full" aria-label={tView('condition')}>
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent alignItemWithTrigger={false}>
                                        {(field ? availableOperators(field, rule.operator) : []).map((operator) => (
                                            <SelectItem key={operator} value={operator}>
                                                {labels[operator]}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                                {!needsValue ? (
                                    <span className="hidden sm:block" />
                                ) : field && isSelection(rule.operator) ? (
                                    <FilterSelection
                                        key={key(field)}
                                        field={field}
                                        entries={entries}
                                        value={rule.value}
                                        change={(value) => update(index, { value })}
                                    />
                                ) : field && ['date', 'created_time', 'last_edited_time'].includes(field.type) ? (
                                    <DateEditor
                                        label={tView('chooseValue')}
                                        value={rule.value || null}
                                        onSave={(v) => update(index, { value: v ?? '' })}
                                    />
                                ) : field?.type === 'text' &&
                                  field.catalog &&
                                  (rule.operator === 'is' || rule.operator === 'is_not') ? (
                                    <CatalogPicker
                                        catalog={field.catalog}
                                        value={rule.value}
                                        onSave={(value) => update(index, { value: value ?? '' })}
                                    />
                                ) : useChoices ? (
                                    <Select
                                        modal={false}
                                        items={Object.fromEntries(options.map((item) => [String(item.id), item.label]))}
                                        value={rule.value || null}
                                        onValueChange={(value) => update(index, { value: value ?? '' })}
                                    >
                                        <SelectTrigger className="w-full" aria-label={tView('filterValue')}>
                                            <SelectValue placeholder={tView('chooseValue')} />
                                        </SelectTrigger>
                                        <SelectContent alignItemWithTrigger={false}>
                                            {options.map((item) => (
                                                <SelectItem key={item.id} value={String(item.id)}>
                                                    {item.label}
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                ) : (
                                    <Input
                                        aria-label={
                                            field?.type === 'duration' ? tView('filterMinutes') : tView('filterValue')
                                        }
                                        type={
                                            field &&
                                            ['number', 'rating', 'duration', 'word_count', 'reading_time'].includes(
                                                field.type,
                                            )
                                                ? 'number'
                                                : 'text'
                                        }
                                        step="any"
                                        value={rule.value}
                                        onChange={(event) => update(index, { value: event.target.value })}
                                        placeholder={field?.type === 'duration' ? tView('minutes') : tView('value')}
                                    />
                                )}
                                <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon-sm"
                                    aria-label={tView('removeCondition')}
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
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-neutral-300 pt-3 dark:border-neutral-700">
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
                        <Plus /> {tView('addCondition')}
                    </Button>
                    <div className="flex gap-2">
                        <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => {
                                setDraft({ combinator: 'and', rules: [] });
                                setDraftChecked(false);
                            }}
                        >
                            {tView('reset')}
                        </Button>
                        <Button
                            type="button"
                            size="sm"
                            disabled={incomplete}
                            onClick={() => {
                                toggle?.onChange(draftChecked);
                                onChange(draft);
                                setOpen(false);
                            }}
                        >
                            {tView('apply')}
                        </Button>
                    </div>
                </div>
            </PopoverContent>
        </Popover>
    );
}

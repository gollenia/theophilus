import {
    type ActionProps,
    isOptionGroupArray,
    QueryBuilder,
    type RuleGroupType,
    type ValueEditorProps,
    type ValueSelectorProps,
} from 'react-querybuilder';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import type { CollectionProperty } from '@/components/views/table/types';
import type { ChartFilter } from './chartFilters';

function Action({ handleOnClick, label, disabled, title }: ActionProps) {
    return (
        <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={disabled}
            title={title}
            onClick={(event) => handleOnClick(event)}
        >
            {label}
        </Button>
    );
}

function Selector({
    options,
    value,
    handleOnChange,
    disabled,
    title,
}: Pick<ValueSelectorProps, 'options' | 'value' | 'handleOnChange' | 'disabled' | 'title'>) {
    const flattened = isOptionGroupArray(options) ? options.flatMap((group) => group.options) : options;
    const items = Object.fromEntries(flattened.map((option) => [option.name, option.label]));
    return (
        <Select
            items={items}
            value={value || null}
            disabled={disabled}
            onValueChange={(next) => {
                if (next !== null) handleOnChange(next);
            }}
        >
            <SelectTrigger className="w-full bg-background" size="sm" aria-label={title || 'Auswahl'}>
                <SelectValue placeholder="Auswählen" />
            </SelectTrigger>
            <SelectContent>
                {flattened.map((option) => (
                    <SelectItem key={option.name} value={option.name}>
                        {option.label}
                    </SelectItem>
                ))}
            </SelectContent>
        </Select>
    );
}

function ValueEditor({ value, handleOnChange, inputType, values, fieldData }: ValueEditorProps) {
    if (fieldData.type === 'boolean' || fieldData.type === 'select' || fieldData.type === 'status') {
        const options = (values ?? []) as { name: string; label: string }[];
        return (
            <Selector
                options={options.map((option) => ({ ...option, value: option.name }))}
                value={value}
                handleOnChange={handleOnChange}
                title="Filterwert"
            />
        );
    }
    return (
        <Input
            aria-label="Filterwert"
            type={inputType ?? 'text'}
            value={value ?? ''}
            onChange={(event) => handleOnChange(event.target.value)}
        />
    );
}

export function ChartFilterEditor({
    properties,
    filters,
    onChange,
    heading = 'Filter',
}: {
    properties: CollectionProperty[];
    filters: ChartFilter[];
    onChange: (filters: ChartFilter[]) => void;
    heading?: string;
}) {
    const fields = properties
        .filter((property) =>
            ['text', 'number', 'formula', 'date', 'boolean', 'select', 'status'].includes(property.type),
        )
        .map((property) => ({
            name: String(property.id),
            label: property.name,
            type: property.type,
            inputType:
                property.type === 'number' || property.type === 'formula'
                    ? ('number' as const)
                    : property.type === 'date'
                      ? ('date' as const)
                      : ('text' as const),
            values:
                property.type === 'boolean'
                    ? [
                          { name: 'true', label: 'Ja' },
                          { name: 'false', label: 'Nein' },
                      ]
                    : (property.options ?? []).map((option) => ({ name: String(option.id), label: option.label })),
            operators:
                property.type === 'text'
                    ? [
                          { name: '=', label: 'ist' },
                          { name: '!=', label: 'ist nicht' },
                          { name: 'contains', label: 'enthält' },
                      ]
                    : ['number', 'formula', 'date'].includes(property.type)
                      ? [
                            { name: '=', label: 'ist' },
                            { name: '!=', label: 'ist nicht' },
                            { name: '>', label: 'größer als' },
                            { name: '>=', label: 'mindestens' },
                            { name: '<', label: 'kleiner als' },
                            { name: '<=', label: 'höchstens' },
                        ]
                      : [
                            { name: '=', label: 'ist' },
                            { name: '!=', label: 'ist nicht' },
                        ],
        }));
    const query: RuleGroupType = { combinator: 'and', rules: filters.map((filter) => ({ ...filter })) };
    return (
        <div className="space-y-2">
            <p className="text-sm font-medium">{heading}</p>
            <p className="text-xs text-muted-foreground">Alle Bedingungen müssen zutreffen.</p>
            <QueryBuilder
                fields={fields}
                query={query}
                onQueryChange={(next) =>
                    onChange(
                        next.rules
                            .filter((rule) => 'field' in rule)
                            .map((rule) => ({
                                ...(rule.id ? { id: rule.id } : {}),
                                field: String(rule.field),
                                operator: String(rule.operator),
                                value: String(rule.value ?? ''),
                            })),
                    )
                }
                controlElements={{
                    actionElement: Action,
                    valueSelector: Selector,
                    valueEditor: ValueEditor,
                    combinatorSelector: () => null,
                    addGroupAction: null,
                }}
                controlClassnames={{
                    queryBuilder: 'space-y-2',
                    ruleGroup: 'space-y-2',
                    header: 'flex gap-2',
                    body: 'space-y-2',
                    rule: 'grid gap-2 sm:grid-cols-[1fr_1fr_1fr_auto]',
                }}
                translations={{
                    addRule: { label: 'Filter hinzufügen', title: 'Filter hinzufügen' },
                    removeRule: { label: 'Entfernen', title: 'Filter entfernen' },
                }}
            />
        </div>
    );
}

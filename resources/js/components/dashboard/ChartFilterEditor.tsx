import { useMemo } from 'react';
import { Filters } from '@/components/reui/filters/filters';
import type { FilterEditorProps, FilterField, FilterOperator } from '@/components/reui/filters/filters-types';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import type { CollectionProperty } from '@/components/views/table/types';
import { chartFiltersFromQuery, chartFiltersToQuery } from './chartFilterAdapter';
import type { ChartFilter } from './chartFilters';

const equalOperators: FilterOperator[] = [
    { value: '=', label: 'ist', inverse: '!=' },
    { value: '!=', label: 'ist nicht', inverse: '=' },
];
const numberOperators: FilterOperator[] = [
    ...equalOperators,
    { value: '>', label: 'größer als', inverse: '<=' },
    { value: '>=', label: 'mindestens', inverse: '<' },
    { value: '<', label: 'kleiner als', inverse: '>=' },
    { value: '<=', label: 'höchstens', inverse: '>' },
];
const textOperators: FilterOperator[] = [
    ...equalOperators,
    { value: 'contains', label: 'enthält', inverse: 'not_contains' },
    { value: 'not_contains', label: 'enthält nicht', inverse: 'contains' },
];

function DateEditor({ value, onValueChange, commit, autoFocusProps, field }: FilterEditorProps) {
    return (
        <div className="flex w-64 flex-col gap-2 p-3">
            <Input
                {...autoFocusProps}
                type="date"
                aria-label={field.label}
                value={typeof value === 'string' ? value : ''}
                onChange={(event) => onValueChange(event.target.value)}
            />
            <Button type="button" size="sm" onClick={() => commit()}>
                Übernehmen
            </Button>
        </div>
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
    const fields: FilterField[] = useMemo(
        () =>
            properties
                .filter((property) =>
                    ['text', 'number', 'formula', 'date', 'boolean', 'select', 'status'].includes(property.type),
                )
                .map((property) => ({
                    id: String(property.id),
                    label: property.name,
                    type:
                        property.type === 'boolean' || property.type === 'select' || property.type === 'status'
                            ? 'select'
                            : property.type === 'number' || property.type === 'formula'
                              ? 'number'
                              : 'text',
                    operators:
                        property.type === 'text'
                            ? textOperators
                            : ['number', 'formula', 'date'].includes(property.type)
                              ? numberOperators
                              : equalOperators,
                    ...(property.type === 'date' ? { editor: DateEditor } : {}),
                    ...(property.type === 'boolean'
                        ? {
                              options: [
                                  { value: 'true', label: 'Ja' },
                                  { value: 'false', label: 'Nein' },
                              ],
                          }
                        : property.type === 'select' || property.type === 'status'
                          ? {
                                options: (property.options ?? []).map((option) => ({
                                    value: String(option.id),
                                    label: option.label,
                                })),
                            }
                          : {}),
                })),
        [properties],
    );
    const query = chartFiltersToQuery(filters);
    return (
        <div className="flex flex-col gap-2">
            <p className="text-sm font-medium">{heading}</p>
            {filters.length > 1 && <p className="text-xs text-muted-foreground">Alle Bedingungen müssen zutreffen.</p>}
            <Filters
                fields={fields}
                query={query}
                size="sm"
                disabled={fields.length === 0 && filters.length === 0}
                labels={{
                    addFilter: 'Bedingung hinzufügen',
                    searchFields: 'Eigenschaft suchen',
                    searchOperators: 'Bedingung suchen',
                    searchOptions: 'Auswahl suchen',
                    apply: 'Übernehmen',
                    discard: 'Abbrechen',
                    back: 'Zurück',
                    clear: 'Leeren',
                    empty: 'Keine Ergebnisse',
                    selectCondition: 'Bedingung auswählen',
                    remove: 'Entfernen',
                    duplicate: 'Duplizieren',
                    negate: 'Umkehren',
                    valuePlaceholder: 'Wert eingeben',
                    filtersLabel: 'Bedingungen',
                    selectPlaceholder: 'Auswählen',
                    noValue: 'Kein Wert',
                    incomplete: 'unvollständig',
                }}
                onBeforeQueryChange={(next) =>
                    next.combinator === 'and' &&
                    next.rules.length <= 20 &&
                    next.rules.every((rule) => rule.type === 'rule' && !rule.negated)
                }
                onQueryChange={(next) => onChange(chartFiltersFromQuery(next))}
            />
            {fields.length === 0 && (
                <p className="text-xs text-muted-foreground">Keine filterbaren Eigenschaften vorhanden.</p>
            )}
        </div>
    );
}

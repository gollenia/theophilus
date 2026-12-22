import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Filters } from '@/components/reui/filters/filters';
import type { FilterEditorProps, FilterField, FilterOperator } from '@/components/reui/filters/filters-types';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import type { CollectionProperty } from '@/components/views/table/types';
import { chartFiltersFromQuery, chartFiltersToQuery } from './chartFilterAdapter';
import type { ChartFilter } from './chartFilters';

function DateEditor({ value, onValueChange, commit, autoFocusProps, field }: FilterEditorProps) {
    const { t: tDash } = useTranslation('dashboard');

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
                {tDash('apply')}
            </Button>
        </div>
    );
}

export function ChartFilterEditor({
    properties,
    filters,
    onChange,
    heading,
}: {
    properties: CollectionProperty[];
    filters: ChartFilter[];
    onChange: (filters: ChartFilter[]) => void;
    heading?: string;
}) {
    const { t: tDash } = useTranslation('dashboard');

    const fields: FilterField[] = useMemo(() => {
        const equalOperators: FilterOperator[] = [
            { value: '=', label: tDash('is'), inverse: '!=' },
            { value: '!=', label: tDash('notEqual'), inverse: '=' },
        ];
        const numberOperators: FilterOperator[] = [
            ...equalOperators,
            { value: '>', label: tDash('greater'), inverse: '<=' },
            { value: '>=', label: tDash('atLeast'), inverse: '<' },
            { value: '<', label: tDash('less'), inverse: '>=' },
            { value: '<=', label: tDash('atMost'), inverse: '>' },
        ];
        const textOperators: FilterOperator[] = [
            ...equalOperators,
            { value: 'contains', label: tDash('contains'), inverse: 'not_contains' },
            { value: 'not_contains', label: tDash('notContains'), inverse: 'contains' },
        ];

        return properties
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
                              { value: 'true', label: tDash('yes') },
                              { value: 'false', label: tDash('no') },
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
            }));
    }, [properties, tDash]);
    const query = chartFiltersToQuery(filters);
    return (
        <div className="flex flex-col gap-2">
            <p className="text-sm font-medium">{heading ?? tDash('filter')}</p>
            {filters.length > 1 && <p className="text-xs text-muted-foreground">{tDash('matchAll')}</p>}
            <Filters
                fields={fields}
                query={query}
                size="sm"
                disabled={fields.length === 0 && filters.length === 0}
                labels={{
                    addFilter: tDash('addCondition'),
                    searchFields: tDash('searchProperty'),
                    searchOperators: tDash('searchCondition'),
                    searchOptions: tDash('searchOptions'),
                    apply: tDash('apply'),
                    discard: tDash('cancel'),
                    back: tDash('back'),
                    clear: tDash('clear'),
                    empty: tDash('noResults'),
                    selectCondition: tDash('chooseCondition'),
                    remove: tDash('remove'),
                    duplicate: tDash('duplicate'),
                    negate: tDash('invert'),
                    valuePlaceholder: tDash('enterValue'),
                    filtersLabel: tDash('conditions'),
                    selectPlaceholder: tDash('choose'),
                    noValue: tDash('noValue'),
                    incomplete: tDash('incompleteLabel'),
                }}
                onBeforeQueryChange={(next) =>
                    next.combinator === 'and' &&
                    next.rules.length <= 20 &&
                    next.rules.every((rule) => rule.type === 'rule' && !rule.negated)
                }
                onQueryChange={(next) => onChange(chartFiltersFromQuery(next))}
            />
            {fields.length === 0 && <p className="text-xs text-muted-foreground">{tDash('noFiltersAvailable')}</p>}
        </div>
    );
}

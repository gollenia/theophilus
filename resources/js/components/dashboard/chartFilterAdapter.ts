import type { FilterQuery } from '@/components/reui/filters/filters-types';
import type { ChartFilter } from './chartFilters';

export function chartFiltersToQuery(filters: ChartFilter[]): FilterQuery {
    return {
        id: 'root',
        type: 'group',
        combinator: 'and',
        rules: filters.map((filter, index) => ({
            id: filter.id || `saved-${index}`,
            type: 'rule',
            path: [filter.field],
            operator: filter.operator,
            value: filter.value,
        })),
    };
}

export function chartFiltersFromQuery(query: FilterQuery): ChartFilter[] {
    return query.rules.flatMap((rule) =>
        rule.type === 'rule'
            ? [
                  {
                      id: rule.id,
                      field: rule.path[0] ?? '',
                      operator: rule.operator,
                      value: rule.value == null ? '' : String(rule.value),
                  },
              ]
            : [],
    );
}

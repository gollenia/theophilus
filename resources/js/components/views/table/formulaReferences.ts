import { inputs } from '../../catalogs/catalog.ts';
import type { RepeaterField } from './repeater';
import type { CollectionProperty } from './types';

export type FormulaSources = { fields: RepeaterField[] } | { properties: CollectionProperty[] };
type Reference = { from: number; to: number; label: string };

// Only decorate recognized references. The document always contains the original expression.
export function formulaReferences(text: string, sources: FormulaSources): Reference[] {
    const result: Reference[] = [];
    function fields(expression: string, offset: number, items: RepeaterField[]) {
        for (const token of expression.matchAll(/\b[a-z_][a-z0-9_]*\b/g)) {
            const field = items.find((f) => f.key === token[0]);
            if (field)
                result.push({
                    from: offset + token.index,
                    to: offset + token.index + token[0].length,
                    label: field.label,
                });
        }
    }
    if ('fields' in sources) {
        fields(text, 0, sources.fields);
        return result;
    }
    // Skip quoted literals, except for the arithmetic argument of a row aggregate.
    const tokens =
        /"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|\b(prop|catalog|has_value|row_count|row_sum|row_max|row_min|row_avg)[ \t]*\([ \t]*(\d+)[ \t]*(?:\)|,[ \t]*(["'])([^"'\n]*)\3[ \t]*\))/g;
    for (const match of text.matchAll(tokens)) {
        const [call, method, id, quote, expression] = match;
        if (!id) continue;
        const property = sources.properties.find((p) => p.id === Number(id));
        if (!property) continue;
        if (method === 'catalog') {
            const column = property.catalog?.fields.find((f) => f.key === expression);
            if (column)
                result.push({
                    from: match.index,
                    to: match.index + call.length,
                    label: property.name + ' › ' + column.label,
                });
            continue;
        }
        const start = match.index + call.indexOf(id);
        result.push({
            from: method === 'prop' ? match.index : start,
            to: method === 'prop' ? match.index + call.length : start + id.length,
            label: property.name,
        });
        if (quote && property.type === 'repeater')
            fields(expression, match.index + call.indexOf(quote) + 1, inputs(property.configuration?.fields ?? []));
    }
    return result;
}

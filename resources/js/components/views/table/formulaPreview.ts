import { type Arithmetic, calculate, type RepeaterRow, readRows, summarizeNumbers } from './repeater.ts';
import type { CollectionEntry, CollectionProperty, PropertyValue } from './types';

type Scalar = number | string | boolean;
type RowOperation = { property_id: number } & (
    | { aggregate: 'row_count' }
    | {
          aggregate: 'row_sum' | 'row_avg' | 'row_min' | 'row_max';
          expression: Arithmetic;
          computed: Record<string, Arithmetic>;
      }
);
type Instruction = Scalar | RowOperation | [string, ...Instruction[]];

import { catalogNames, enrichRow } from '../../catalogs/catalog.ts';

type Inputs = {
    properties: CollectionProperty[];
    values: Map<number, PropertyValue>;
    rows: Map<number, RepeaterRow[]>;
};

function rowsFor(inputs: Inputs, id: number) {
    let rows = inputs.rows.get(id);
    if (!rows) {
        rows = readRows(inputs.values.get(id)?.value_text);
        inputs.rows.set(id, rows);
    }
    const fields = inputs.properties.find((p) => p.id === id)?.configuration?.fields;
    return fields?.some((f) => f.catalog_id) ? rows.map((r) => enrichRow(r, fields)) : rows;
}

function aggregateRows(operation: RowOperation, rows: RepeaterRow[]) {
    if (operation.aggregate === 'row_count') return rows.length;
    const computed = Object.entries(operation.computed);
    const numbers: number[] = [];
    for (const row of rows) {
        const values = computed.length ? { ...row } : row;
        for (const [key, expression] of computed) values[key] = calculate(expression, row);
        const value = calculate(operation.expression, values);
        if (value !== null) numbers.push(value);
    }
    const mode = { row_sum: 'sum', row_min: 'min', row_max: 'max', row_avg: 'avg' } as const;
    const result = summarizeNumbers(numbers, mode[operation.aggregate]);
    return result === null && operation.aggregate === 'row_sum' ? 0 : result;
}
export type FormulaPreview = { inputs: number[]; instructions: Instruction };
type Result = NonNullable<CollectionEntry['formula_results']>[number];

function inputValue(value: PropertyValue | undefined, type: string) {
    if (!value) return null;
    switch (type) {
        case 'number':
            return value.value_number == null ? null : Number(value.value_number);
        case 'date':
            return value.value_date?.slice(0, 10) ?? null;
        case 'boolean':
            return value.value_boolean;
        case 'select':
        case 'status':
            return value.options[0]?.label ?? null;
        default:
            return value.value_text;
    }
}

// Unsupported coercions keep the server value. Missing inputs and arithmetic
// errors clear the preview until the user completes the value.
function evaluate(node: Instruction, inputs: Inputs): Scalar | null | undefined {
    if (!Array.isArray(node))
        return typeof node === 'object' ? aggregateRows(node, rowsFor(inputs, node.property_id)) : node;
    const [op, ...args] = node;
    if (op === 'catalog' || (op === 'prop' && args[1] === 'catalog')) {
        const id = Number(args[0]);
        const property = inputs.properties.find((p) => p.id === id);
        if (property?.configuration?.multiple) {
            return op === 'prop'
                ? catalogNames(property.catalog, inputs.values.get(id)?.value_text).join(', ') || null
                : null;
        }
        const entry = property?.catalog?.items?.[inputs.values.get(id)?.value_text ?? ''];
        return op === 'prop' ? (entry?.name ?? null) : (entry?.values[String(args[1])] ?? null);
    }
    if (op === 'prop' || op === 'has_value') {
        if (op === 'has_value' && args[1] === 'repeater') return rowsFor(inputs, Number(args[0])).length > 0;
        const value = inputValue(inputs.values.get(Number(args[0])), String(args[1]));
        const present = value != null && value !== '';
        return op === 'has_value' ? present : present ? value : null;
    }
    const a = evaluate(args[0], inputs);
    if (a == null) return a;
    if (op === 'if') return evaluate(args[a && a !== '0' ? 1 : 2], inputs);
    if (op === 'not' || op === '!') return !a || a === '0';
    if (op === 'and' || op === 'or') {
        const left = Boolean(a) && a !== '0';
        if (left === (op === 'or')) return left;
        const right = evaluate(args[1], inputs);
        return right == null ? right : Boolean(right) && right !== '0';
    }
    if (typeof a !== 'number') return undefined;
    const numbers = [a];
    for (const arg of args.slice(1)) {
        const value = evaluate(arg, inputs);
        if (value == null) return value;
        if (typeof value !== 'number') return undefined;
        numbers.push(value);
    }
    const b = numbers[1];
    let result: number;
    switch (op) {
        case '+':
            result = b === undefined ? a : a + b;
            break;
        case '-':
            result = b === undefined ? -a : a - b;
            break;
        case '*':
            result = a * b;
            break;
        case '/':
            result = a / b;
            break;
        case '<':
            return a < b;
        case '>':
            return a > b;
        case '<=':
            return a <= b;
        case '>=':
            return a >= b;
        case '==':
            return a === b;
        case '!=':
            return a !== b;
        case 'min':
            result = Math.min(...numbers);
            break;
        case 'max':
            result = Math.max(...numbers);
            break;
        case 'avg':
            result = numbers.reduce((sum, n) => sum + n, 0) / numbers.length;
            break;
        case 'median': {
            numbers.sort((x, y) => x - y);
            const mid = Math.floor(numbers.length / 2);
            result = numbers.length % 2 ? numbers[mid] : (numbers[mid - 1] + numbers[mid]) / 2;
            break;
        }
        default:
            return undefined;
    }
    return Number.isFinite(result) ? result : null;
}

export function previewResults(
    entry: CollectionEntry,
    properties: CollectionProperty[],
    changed: PropertyValue | { property_id: number; rows: RepeaterRow[] },
) {
    const results: Record<number, Result> = {};
    let inputs: Inputs | undefined;
    for (const property of properties) {
        const plan = property.formula?.preview;
        if (!plan?.inputs.includes(changed.property_id)) continue;
        if (!inputs) {
            inputs = {
                properties,
                values: new Map(entry.property_values.map((item) => [item.property_id, item])),
                rows: new Map(),
            };
            if ('rows' in changed) inputs.rows.set(changed.property_id, changed.rows);
            else inputs.values.set(changed.property_id, changed);
        }
        const value = evaluate(plan.instructions, inputs);
        if (value !== undefined) results[property.id] = { value, error: null };
    }
    return results;
}

// A keystroke should only rerender formula cells whose preview changed.
export function createFormulaDraft() {
    const listeners = new Set<() => void>();
    let current: { id: number; results: Record<number, Result> } | undefined;
    function set(next: typeof current) {
        if (next === current) return;
        current = next;
        for (const listener of listeners) listener();
    }
    return {
        subscribe(listener: () => void) {
            listeners.add(listener);
            return () => {
                listeners.delete(listener);
            };
        },
        read: (id: number, propertyId: number) => (current?.id === id ? current.results[propertyId] : undefined),
        publish: (id: number, results: Record<number, Result>) => set({ id, results }),
        update: (entry: CollectionEntry, properties: CollectionProperty[], changed: PropertyValue) =>
            set({ id: entry.id, results: previewResults(entry, properties, changed) }),
        clear: () => set(undefined),
    };
}

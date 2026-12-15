import { resolvePropValue } from '@json-render/core';
import { z } from 'zod';

export const interactivePath = z
    .string()
    .regex(/^\/[A-Za-z][A-Za-z0-9_]{0,39}$/)
    .refine((value) => value !== '/constructor' && value !== '/prototype');

export const unaryOperations = [
    'sqrt',
    'log',
    'log10',
    'exp',
    'sin',
    'cos',
    'tan',
    'abs',
    'not',
    'sum',
    'average',
    'random',
] as const;
export const binaryOperations = [
    'add',
    'subtract',
    'multiply',
    'divide',
    'percent',
    'pow',
    'min',
    'max',
    'mod',
    'round',
    'equal',
    'notEqual',
    'less',
    'lessEqual',
    'greater',
    'greaterEqual',
    'and',
    'or',
    'range',
] as const;
export type InteractiveExpression =
    | number
    | string
    | boolean
    | { $state: string }
    | {
          $computed: string;
          args: {
              value?: InteractiveExpression;
              factor?: InteractiveExpression;
              whenTrue?: InteractiveExpression;
              whenFalse?: InteractiveExpression;
              expression?: string;
              context?: InteractiveExpression;
              initial?: InteractiveExpression;
          };
      };

const reference = z.strictObject({ $state: interactivePath });
export const interactiveExpression: z.ZodType<InteractiveExpression> = z.lazy(() =>
    z.union([
        z.number().finite().min(-1000000).max(1000000),
        z.string().max(200),
        z.boolean(),
        reference,
        z.strictObject({
            $computed: z.enum(['pi', 'e']),
            args: z.union([z.strictObject({}), z.tuple([])]).transform(() => ({})),
        }),
        z.strictObject({
            $computed: z.enum(['map', 'filter']),
            args: z.strictObject({
                value: interactiveExpression,
                expression: z.string().max(8000),
                context: interactiveExpression.optional(),
            }),
        }),
        z.strictObject({
            $computed: z.literal('reduce'),
            args: z.strictObject({
                value: interactiveExpression,
                expression: z.string().max(8000),
                context: interactiveExpression.optional(),
                initial: interactiveExpression,
            }),
        }),
        z.strictObject({ $computed: z.enum(unaryOperations), args: z.strictObject({ value: interactiveExpression }) }),
        z.strictObject({
            $computed: z.enum(binaryOperations),
            args: z.strictObject({ value: interactiveExpression, factor: interactiveExpression }),
        }),
        z.strictObject({
            $computed: z.literal('if'),
            args: z.strictObject({
                value: interactiveExpression,
                whenTrue: interactiveExpression,
                whenFalse: interactiveExpression,
            }),
        }),
    ]),
);

export type ExpressionType = 'number' | 'string' | 'boolean' | 'numberArray' | 'stringArray';
export function expressionType(
    expression: InteractiveExpression,
    state: Record<string, unknown>,
    depth = 0,
): ExpressionType | null {
    if (depth > 8) return null;
    if (typeof expression === 'number') return 'number';
    if (typeof expression === 'string') return 'string';
    if (typeof expression === 'boolean') return 'boolean';
    if ('$state' in expression) {
        const key = expression.$state.slice(1);
        if (!Object.hasOwn(state, key)) return null;
        const value = state[key];
        if (typeof value === 'number') return 'number';
        if (typeof value === 'string') return 'string';
        if (typeof value === 'boolean') return 'boolean';
        if (Array.isArray(value) && value.every((item) => typeof item === 'number')) return 'numberArray';
        return Array.isArray(value) && value.every((item) => typeof item === 'string') ? 'stringArray' : null;
    }
    const { $computed: operation, args } = expression;
    if (operation === 'pi' || operation === 'e') return 'number';
    if (args.value === undefined) return null;
    const value = expressionType(args.value, state, depth + 1);
    if (operation === 'map' || operation === 'filter' || operation === 'reduce') {
        if (value !== 'numberArray' && value !== 'stringArray') return null;
        if (typeof args.expression !== 'string') return null;
        const body = parseArrayBody(args.expression);
        if (body === null) return null;
        const contextType = args.context === undefined ? undefined : expressionType(args.context, state, depth + 1);
        if (args.context !== undefined && !['number', 'string', 'boolean'].includes(contextType ?? '')) return null;
        if (
            operation === 'reduce' &&
            (args.initial === undefined || expressionType(args.initial, state, depth + 1) !== 'number')
        )
            return null;
        const scope = {
            item: value === 'numberArray' ? 0 : '',
            index: 0,
            ...(operation === 'reduce' ? { acc: 0 } : {}),
            ...(contextType ? { context: contextType === 'number' ? 0 : contextType === 'string' ? '' : false } : {}),
        };
        const bodyType = expressionType(body, scope, depth + 1);
        if (operation === 'filter') return bodyType === 'boolean' ? value : null;
        if (operation === 'reduce') return bodyType === 'number' ? 'number' : null;
        return bodyType === 'number' ? 'numberArray' : bodyType === 'string' ? 'stringArray' : null;
    }
    if (operation === 'if') {
        if (value !== 'boolean' || args.whenTrue === undefined || args.whenFalse === undefined) return null;
        const left = expressionType(args.whenTrue, state, depth + 1);
        return left && left === expressionType(args.whenFalse, state, depth + 1) ? left : null;
    }
    if (operation === 'sum' || operation === 'average') return value === 'numberArray' ? 'number' : null;
    if (operation === 'not') return value === 'boolean' ? 'boolean' : null;
    if (operation === 'random') return value === 'number' ? 'number' : null;
    if (unaryOperations.includes(operation as (typeof unaryOperations)[number]))
        return value === 'number' ? 'number' : null;
    if (args.factor === undefined) return null;
    const factor = expressionType(args.factor, state, depth + 1);
    if (operation === 'range') return value === 'number' && factor === 'number' ? 'numberArray' : null;
    if (operation === 'and' || operation === 'or')
        return value === 'boolean' && factor === 'boolean' ? 'boolean' : null;
    if (operation === 'equal' || operation === 'notEqual')
        return value && value === factor && value !== 'numberArray' && value !== 'stringArray' ? 'boolean' : null;
    if (['less', 'lessEqual', 'greater', 'greaterEqual'].includes(operation))
        return value === 'number' && factor === 'number' ? 'boolean' : null;
    return value === 'number' && factor === 'number' ? 'number' : null;
}

function parseArrayBody(source: string): InteractiveExpression | null {
    try {
        const value: unknown = JSON.parse(source);
        const pending: [unknown, number][] = [[value, 0]];
        let count = 0;
        while (pending.length) {
            const entry = pending.pop();
            if (!entry) break;
            const [current, depth] = entry;
            if (++count > 256 || depth > 24) return null;
            if (current && typeof current === 'object') {
                if ('$computed' in current && ['map', 'filter', 'reduce'].includes(String(current.$computed)))
                    return null;
                for (const child of Object.values(current)) pending.push([child, depth + 1]);
            }
        }
        const parsed = interactiveExpression.safeParse(value);
        return parsed.success ? parsed.data : null;
    } catch {
        return null;
    }
}

const numeric = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value);
const safe = (value: number): number | null => (Number.isFinite(value) && Math.abs(value) <= 1e12 ? value : null);
const unary =
    (operation: (value: number) => number) =>
    ({ value }: Record<string, unknown>) =>
        numeric(value) ? safe(operation(value)) : null;
const binary =
    (operation: (value: number, factor: number) => number) =>
    ({ value, factor }: Record<string, unknown>) =>
        numeric(value) && numeric(factor) ? safe(operation(value, factor)) : null;
function collectionOperation(operation: 'map' | 'filter' | 'reduce', args: Record<string, unknown>): unknown {
    const { value, expression, context, initial } = args;
    if (
        !Array.isArray(value) ||
        value.length > 100 ||
        !value.every((item) => typeof item === 'string' || numeric(item)) ||
        typeof expression !== 'string'
    )
        return null;
    if (context !== undefined && !(typeof context === 'string' || typeof context === 'boolean' || numeric(context)))
        return null;
    const body = parseArrayBody(expression);
    if (body === null || (operation === 'reduce' && !numeric(initial))) return null;
    const result: (number | string)[] = [];
    let accumulator = initial;
    for (const [index, item] of value.entries()) {
        const resultValue = resolvePropValue(body, {
            stateModel: { item, index, acc: accumulator, ...(context === undefined ? {} : { context }) },
            functions: interactiveFunctions,
        });
        if (operation === 'filter') {
            if (typeof resultValue !== 'boolean') return null;
            if (resultValue) result.push(item);
        } else if (operation === 'map') {
            if (!(numeric(resultValue) || (typeof resultValue === 'string' && resultValue.length <= 200))) return null;
            result.push(resultValue);
        } else {
            if (!numeric(resultValue)) return null;
            accumulator = safe(resultValue);
            if (accumulator === null) return null;
        }
    }
    return operation === 'reduce' ? accumulator : result;
}

export const interactiveFunctions = {
    pi: () => Math.PI,
    e: () => Math.E,
    range: ({ value, factor }: Record<string, unknown>) => {
        if (
            !numeric(value) ||
            !numeric(factor) ||
            !Number.isSafeInteger(value) ||
            !Number.isSafeInteger(factor) ||
            factor < value ||
            factor - value > 100
        )
            return null;
        return Array.from({ length: factor - value }, (_, index) => value + index);
    },
    random: ({ value }: Record<string, unknown>) => {
        if (!numeric(value) || !Number.isSafeInteger(value)) return null;
        let seed = (value | 0) + 0x6d2b79f5;
        seed = Math.imul(seed ^ (seed >>> 15), seed | 1);
        seed ^= seed + Math.imul(seed ^ (seed >>> 7), seed | 61);
        return ((seed ^ (seed >>> 14)) >>> 0) / 4294967296;
    },
    map: (args: Record<string, unknown>) => collectionOperation('map', args),
    filter: (args: Record<string, unknown>) => collectionOperation('filter', args),
    reduce: (args: Record<string, unknown>) => collectionOperation('reduce', args),
    add: binary((a, b) => a + b),
    subtract: binary((a, b) => a - b),
    multiply: binary((a, b) => a * b),
    divide: binary((a, b) => a / b),
    percent: binary((a, b) => (a * b) / 100),
    pow: binary((a, b) => a ** b),
    min: binary(Math.min),
    max: binary(Math.max),
    mod: binary((a, b) => a % b),
    round: binary(
        (a, b) =>
            Math.round(a * 10 ** Math.max(-8, Math.min(8, Math.trunc(b)))) /
            10 ** Math.max(-8, Math.min(8, Math.trunc(b))),
    ),
    sqrt: unary(Math.sqrt),
    log: unary(Math.log),
    log10: unary(Math.log10),
    exp: unary(Math.exp),
    sin: unary(Math.sin),
    cos: unary(Math.cos),
    tan: unary(Math.tan),
    abs: unary(Math.abs),
    equal: ({ value, factor }: Record<string, unknown>) => (value == null || factor == null ? null : value === factor),
    notEqual: ({ value, factor }: Record<string, unknown>) =>
        value == null || factor == null ? null : value !== factor,
    less: ({ value, factor }: Record<string, unknown>) => (numeric(value) && numeric(factor) ? value < factor : null),
    lessEqual: ({ value, factor }: Record<string, unknown>) =>
        numeric(value) && numeric(factor) ? value <= factor : null,
    greater: ({ value, factor }: Record<string, unknown>) =>
        numeric(value) && numeric(factor) ? value > factor : null,
    greaterEqual: ({ value, factor }: Record<string, unknown>) =>
        numeric(value) && numeric(factor) ? value >= factor : null,
    and: ({ value, factor }: Record<string, unknown>) =>
        typeof value === 'boolean' && typeof factor === 'boolean' ? value && factor : null,
    or: ({ value, factor }: Record<string, unknown>) =>
        typeof value === 'boolean' && typeof factor === 'boolean' ? value || factor : null,
    not: ({ value }: Record<string, unknown>) => (typeof value === 'boolean' ? !value : null),
    if: ({ value, whenTrue: yes, whenFalse: no }: Record<string, unknown>) =>
        typeof value === 'boolean' ? (value ? yes : no) : null,
    sum: ({ value }: Record<string, unknown>) =>
        Array.isArray(value) && value.every(numeric) ? safe(value.reduce((a, b) => a + b, 0)) : null,
    average: ({ value }: Record<string, unknown>) =>
        Array.isArray(value) && value.length && value.every(numeric)
            ? safe(value.reduce((a, b) => a + b, 0) / value.length)
            : null,
};

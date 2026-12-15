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
] as const;
export type InteractiveExpression =
    | number
    | string
    | boolean
    | { $state: string }
    | {
          $computed: string;
          args: {
              value: InteractiveExpression;
              factor?: InteractiveExpression;
              whenTrue?: InteractiveExpression;
              whenFalse?: InteractiveExpression;
          };
      };

const reference = z.strictObject({ $state: interactivePath });
export const interactiveExpression: z.ZodType<InteractiveExpression> = z.lazy(() =>
    z.union([
        z.number().finite().min(-1000000).max(1000000),
        z.string().max(200),
        z.boolean(),
        reference,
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

export type ExpressionType = 'number' | 'string' | 'boolean' | 'numberArray';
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
        return Array.isArray(value) && value.every((item) => typeof item === 'number') ? 'numberArray' : null;
    }
    const { $computed: operation, args } = expression;
    const value = expressionType(args.value, state, depth + 1);
    if (operation === 'if') {
        if (value !== 'boolean' || args.whenTrue === undefined || args.whenFalse === undefined) return null;
        const left = expressionType(args.whenTrue, state, depth + 1);
        return left && left === expressionType(args.whenFalse, state, depth + 1) ? left : null;
    }
    if (operation === 'sum' || operation === 'average') return value === 'numberArray' ? 'number' : null;
    if (operation === 'not') return value === 'boolean' ? 'boolean' : null;
    if (unaryOperations.includes(operation as (typeof unaryOperations)[number]))
        return value === 'number' ? 'number' : null;
    if (args.factor === undefined) return null;
    const factor = expressionType(args.factor, state, depth + 1);
    if (operation === 'and' || operation === 'or')
        return value === 'boolean' && factor === 'boolean' ? 'boolean' : null;
    if (operation === 'equal' || operation === 'notEqual')
        return value && value === factor && value !== 'numberArray' ? 'boolean' : null;
    if (['less', 'lessEqual', 'greater', 'greaterEqual'].includes(operation))
        return value === 'number' && factor === 'number' ? 'boolean' : null;
    return value === 'number' && factor === 'number' ? 'number' : null;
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
export const interactiveFunctions = {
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

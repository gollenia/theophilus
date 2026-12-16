import { z } from 'zod';
import { colorPalette } from '../../lib/color-palette.ts';
import { interactiveColorNames } from './interactive-colors.ts';
import { interactiveExpression, interactivePath } from './interactive-expressions.ts';
import { validInteractiveSpec } from './interactive-validation.ts';

const name = z
    .string()
    .regex(/^[A-Za-z][A-Za-z0-9_]{0,39}$/)
    .refine((value) => value !== 'constructor' && value !== 'prototype');
const path = interactivePath;
const text = z.string().min(1).max(200);
const number = z.number().finite().min(-10000).max(10000);
const binding = z.strictObject({ $bindState: path });
const numericValue = interactiveExpression;
const visibility = z.union([
    z.strictObject({ $state: path, eq: z.union([number, z.string().max(200), z.boolean()]) }),
    z.strictObject({ $value: interactiveExpression, eq: z.boolean() }),
]);
const options = z
    .array(z.strictObject({ value: text, label: text }))
    .min(2)
    .max(12)
    .refine((items) => new Set(items.map((item) => item.value)).size === items.length);
const containerProps = z.union([z.strictObject({}), z.tuple([])]).transform(() => ({}));
const color = z.enum(interactiveColorNames);
const dynamicColor = z.union([color, interactiveExpression]);
const shapeBase = {
    id: name,
    fill: dynamicColor.optional(),
    stroke: dynamicColor.optional(),
    strokeWidth: numericValue.optional(),
    rotation: numericValue.optional(),
};
const svgShape = z.discriminatedUnion('type', [
    z.strictObject({ ...shapeBase, type: z.literal('circle'), cx: numericValue, cy: numericValue, r: numericValue }),
    z.strictObject({
        ...shapeBase,
        type: z.literal('ellipse'),
        cx: numericValue,
        cy: numericValue,
        rx: numericValue,
        ry: numericValue,
    }),
    z.strictObject({
        ...shapeBase,
        type: z.enum(['polyline', 'polygon']),
        points: z
            .array(z.strictObject({ x: numericValue, y: numericValue }))
            .min(2)
            .max(80),
        originX: numericValue.optional(),
        originY: numericValue.optional(),
    }),
    z.strictObject({
        ...shapeBase,
        type: z.literal('rect'),
        x: numericValue,
        y: numericValue,
        width: numericValue,
        height: numericValue,
    }),
    z.strictObject({
        ...shapeBase,
        type: z.literal('line'),
        x1: numericValue,
        y1: numericValue,
        x2: numericValue,
        y2: numericValue,
    }),
    z.strictObject({
        ...shapeBase,
        type: z.literal('text'),
        x: numericValue,
        y: numericValue,
        text,
        fontSize: numericValue.optional(),
    }),
]);
const element = z.discriminatedUnion('type', [
    z.strictObject({ type: z.literal('Stack'), props: containerProps, children: z.array(name).min(1).max(32) }),
    z.strictObject({
        type: z.literal('Columns'),
        props: z.strictObject({ columns: z.number().int().min(1).max(4) }),
        children: z.array(name).min(1).max(16),
    }),
    z.strictObject({
        type: z.literal('Grid'),
        props: z.strictObject({ columns: z.number().int().min(1).max(4) }),
        children: z.array(name).min(1).max(16),
    }),
    z.strictObject({
        type: z.literal('Info'),
        props: z.strictObject({ title: text }),
        children: z.array(name).min(1).max(16),
    }),
    z.strictObject({ type: z.literal('Divider'), props: containerProps }),
    z.strictObject({
        type: z.literal('FlowStep'),
        props: z.strictObject({
            title: text,
            description: text.optional(),
            tone: z.enum(['outline', 'neutral', 'sky', 'violet', 'emerald', 'amber']).optional(),
            align: z.enum(['left', 'center']).optional(),
        }),
    }),
    z.strictObject({
        type: z.literal('FlowArrow'),
        props: z.strictObject({ direction: z.enum(['down', 'right']).optional() }),
    }),
    z.strictObject({ type: z.literal('Heading'), props: z.strictObject({ text }) }),
    z.strictObject({ type: z.literal('Text'), props: z.strictObject({ text }), visible: visibility.optional() }),
    z.strictObject({
        type: z.literal('Slider'),
        props: z.strictObject({
            label: text,
            min: number,
            max: number,
            step: z.number().finite().positive().max(10000),
            value: binding,
        }),
    }),
    z.strictObject({
        type: z.literal('NumberInput'),
        props: z.strictObject({
            label: text,
            min: number,
            max: number,
            step: z.number().finite().positive().max(10000),
            value: binding,
        }),
    }),
    z.strictObject({ type: z.literal('Switch'), props: z.strictObject({ label: text, checked: binding }) }),
    z.strictObject({
        type: z.enum(['TextInput', 'DateInput']),
        props: z.strictObject({ label: text, value: binding }),
    }),
    z.strictObject({ type: z.literal('Checkbox'), props: z.strictObject({ label: text, checked: binding }) }),
    z.strictObject({
        type: z.literal('Button'),
        props: z.strictObject({
            label: text,
            target: path,
            value: z.union([number, z.string().max(200), z.boolean()]),
        }),
    }),
    z.strictObject({ type: z.literal('Select'), props: z.strictObject({ label: text, value: binding, options }) }),
    z.strictObject({
        type: z.literal('Quiz'),
        props: z.strictObject({ question: text, value: binding, options, correct: text }),
    }),
    z.strictObject({
        type: z.enum(['TextQuiz', 'Cloze']),
        props: z.strictObject({
            question: text,
            suffix: z.string().max(200).optional(),
            value: binding,
            correct: text,
        }),
    }),
    z.strictObject({
        type: z.literal('MultiQuiz'),
        props: z.strictObject({ question: text, value: binding, options, correct: z.array(text).min(1).max(12) }),
    }),
    z.strictObject({
        type: z.literal('Result'),
        props: z.strictObject({
            label: text,
            value: numericValue,
            unit: z.string().max(30).optional(),
            decimals: z.number().int().min(0).max(8).optional(),
        }),
        visible: visibility.optional(),
    }),
    z.strictObject({
        type: z.literal('DynamicText'),
        props: z.strictObject({
            label: z.string().max(200),
            value: interactiveExpression,
            unit: z.string().max(30).optional(),
            decimals: z.number().int().min(0).max(8).optional(),
        }),
        visible: visibility.optional(),
    }),
    z.strictObject({
        type: z.literal('Progress'),
        props: z.strictObject({
            label: text,
            value: numericValue,
            max: z.number().positive().max(1000000),
            color: z.enum(Object.keys(colorPalette)).optional(),
            showValue: z.boolean().optional(),
        }),
        visible: visibility.optional(),
    }),
    z.strictObject({
        type: z.literal('Gauge'),
        props: z.strictObject({ label: text, value: numericValue, max: z.number().positive().max(1000000) }),
        visible: visibility.optional(),
    }),
    z.strictObject({
        type: z.literal('Chart'),
        visible: visibility.optional(),
        props: z.strictObject({
            label: text,
            chartType: z.enum(['bar', 'line', 'pie']),
            points: z
                .array(z.strictObject({ label: text, value: numericValue }))
                .min(1)
                .max(20),
        }),
    }),
    z.strictObject({
        type: z.literal('Svg'),
        props: z.strictObject({
            label: text,
            width: z.number().positive().max(2000),
            height: z.number().positive().max(2000),
            shapes: z.array(svgShape).max(80),
        }),
    }),
    z.strictObject({
        type: z.literal('Scatter'),
        props: z.strictObject({
            label: text,
            points: z
                .array(z.strictObject({ id: name, x: numericValue, y: numericValue }))
                .min(1)
                .max(100),
        }),
    }),
    z.strictObject({
        type: z.literal('FunctionGraph'),
        props: z.strictObject({ label: text, min: number, max: number, expression: z.string().max(8000) }),
    }),
    z.strictObject({
        type: z.literal('DataTable'),
        props: z.strictObject({
            label: text,
            rows: z.union([z.strictObject({ $state: path }), binding]),
            editable: z.boolean().optional(),
            columns: z
                .array(z.strictObject({ key: name, label: text }))
                .min(1)
                .max(12),
        }),
    }),
    z.strictObject({
        type: z.literal('Repeat'),
        props: z.strictObject({ label: text, items: interactiveExpression }),
    }),
]);
const scalar = z.union([number, z.string().max(200), z.boolean()]);
const row = z.record(name, scalar).refine((value) => Object.keys(value).length <= 12);
const stateValue = z.union([
    scalar,
    z.array(number).max(100),
    z.array(z.string().max(200)).max(100),
    z.array(row).max(100),
]);
const state = z
    .union([z.record(name, stateValue), z.tuple([])])
    .transform((value) => (Array.isArray(value) ? {} : value));
export const interactiveSpecSchema = z.strictObject({ root: name, state, elements: z.record(name, element) });

export type Spec = z.infer<typeof interactiveSpecSchema>;

export function parseInteractiveSpec(value: unknown): Spec | null {
    try {
        if (JSON.stringify(value).length > 32000) return null;
        const pending: [unknown, number][] = [[value, 0]];
        let count = 0;
        while (pending.length) {
            const entry = pending.pop();
            if (!entry) break;
            const [current, depth] = entry;
            if (++count > 3000 || depth > 30) return null;
            if (current && typeof current === 'object') {
                for (const child of Object.values(current)) pending.push([child, depth + 1]);
            }
        }
        const result = interactiveSpecSchema.safeParse(value);
        return result.success && validInteractiveSpec(result.data) ? result.data : null;
    } catch {
        return null;
    }
}

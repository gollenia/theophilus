import { defineCatalog } from '@json-render/core';
import { defineRegistry, JSONUIProvider, Renderer } from '@json-render/react';
import { schema } from '@json-render/react/schema';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';
import {
    InteractiveChart,
    InteractiveNumberInput,
    InteractiveQuiz,
    InteractiveSelect,
    InteractiveSlider,
    InteractiveSwitch,
} from '@/components/editor/interactive-components';
import { InteractiveDataTable, InteractiveRepeat } from '@/components/editor/interactive-data';
import { interactiveFunctions } from '@/components/editor/interactive-example';
import {
    InteractiveButton,
    InteractiveCheckbox,
    InteractiveDateInput,
    InteractiveDynamicText,
    InteractiveProgress,
    InteractiveResult,
    InteractiveTextInput,
} from '@/components/editor/interactive-extra-components';
import { InteractiveFlowArrow, InteractiveFlowStep } from '@/components/editor/interactive-flow';
import { InteractiveMultiQuiz, InteractiveTextQuiz } from '@/components/editor/interactive-learning';
import { InteractiveFunctionGraph, InteractiveGauge, InteractiveScatter } from '@/components/editor/interactive-plots';
import { parseInteractiveSpec } from '@/components/editor/interactive-schema';
import { InteractiveSvg, type InteractiveSvgShape } from '@/components/editor/interactive-svg';
import { Separator } from '@/components/ui/separator';

const inputProps = z.object({
    label: z.string(),
    min: z.number(),
    max: z.number(),
    step: z.number(),
    value: z.number(),
});
const options = z.array(z.object({ value: z.string(), label: z.string() }));
const catalog = defineCatalog(schema, {
    components: {
        Stack: { props: z.object({}), slots: ['default'], description: 'Gruppiert die Inhalte.' },
        Columns: {
            props: z.object({ columns: z.number() }),
            slots: ['default'],
            description: 'Ordnet Inhalte in Spalten an.',
        },
        Grid: {
            props: z.object({ columns: z.number() }),
            slots: ['default'],
            description: 'Ordnet Inhalte in einem Raster an.',
        },
        Info: { props: z.object({ title: z.string() }), slots: ['default'], description: 'Ein Informationsbereich.' },
        Divider: { props: z.object({}), description: 'Eine Trennlinie.' },
        FlowStep: {
            props: z.object({
                title: z.string(),
                description: z.string().optional(),
                tone: z.enum(['outline', 'neutral', 'sky', 'violet', 'emerald', 'amber']).optional(),
                align: z.enum(['left', 'center']).optional(),
            }),
            description: 'Ein beschrifteter Schritt für Abläufe.',
        },
        FlowArrow: {
            props: z.object({ direction: z.enum(['down', 'right']).optional() }),
            description: 'Ein Verbindungspfeil zwischen Schritten.',
        },
        Heading: { props: z.object({ text: z.string() }), description: 'Eine Überschrift.' },
        Text: { props: z.object({ text: z.string() }), description: 'Ein Text.' },
        Slider: { props: inputProps, description: 'Wählt eine Zahl mit einem Schieberegler.' },
        NumberInput: { props: inputProps, description: 'Wählt eine Zahl durch Eingabe.' },
        Switch: { props: z.object({ label: z.string(), checked: z.boolean() }), description: 'Ein Schalter.' },
        TextInput: { props: z.object({ label: z.string(), value: z.string() }), description: 'Ein Textfeld.' },
        DateInput: { props: z.object({ label: z.string(), value: z.string() }), description: 'Eine Datumseingabe.' },
        Checkbox: { props: z.object({ label: z.string(), checked: z.boolean() }), description: 'Eine Checkbox.' },
        Button: {
            props: z.object({
                label: z.string(),
                target: z.string(),
                value: z.union([z.string(), z.number(), z.boolean()]),
            }),
            description: 'Setzt einen lokalen Zustand.',
        },
        Select: {
            props: z.object({ label: z.string(), value: z.string(), options }),
            description: 'Wählt eine Option.',
        },
        Quiz: {
            props: z.object({ question: z.string(), value: z.string(), options, correct: z.string() }),
            description: 'Eine einfache Auswahlaufgabe.',
        },
        TextQuiz: {
            props: z.object({
                question: z.string(),
                suffix: z.string().optional(),
                value: z.string(),
                correct: z.string(),
            }),
            description: 'Eine Freitextfrage.',
        },
        Cloze: {
            props: z.object({
                question: z.string(),
                suffix: z.string().optional(),
                value: z.string(),
                correct: z.string(),
            }),
            description: 'Ein Lückentext mit einer Lücke.',
        },
        MultiQuiz: {
            props: z.object({
                question: z.string(),
                value: z.array(z.string()),
                options,
                correct: z.array(z.string()),
            }),
            description: 'Eine Mehrfachauswahl.',
        },
        DataTable: {
            props: z.object({
                label: z.string(),
                rows: z.array(z.record(z.string(), z.union([z.string(), z.number(), z.boolean()]))),
                columns: z.array(z.object({ key: z.string(), label: z.string() })),
                editable: z.boolean().optional(),
            }),
            description: 'Eine Tabelle aus lokalen Daten.',
        },
        Repeat: {
            props: z.object({ label: z.string(), items: z.array(z.union([z.string(), z.number()])) }),
            description: 'Eine Liste aus lokalen Daten.',
        },
        Result: {
            props: z.object({
                label: z.string(),
                value: z.number().nullable(),
                unit: z.string().optional(),
                decimals: z.number().optional(),
            }),
            description: 'Zeigt ein Ergebnis.',
        },
        DynamicText: {
            props: z.object({
                label: z.string(),
                value: z.unknown(),
                unit: z.string().optional(),
                decimals: z.number().optional(),
            }),
            description: 'Text mit dynamischem Wert.',
        },
        Progress: {
            props: z.object({
                label: z.string(),
                value: z.number().nullable(),
                max: z.number(),
                color: z.string().optional(),
                showValue: z.boolean().optional(),
            }),
            description: 'Fortschrittsbalken mit optionaler Tailwind-Farbe und Prozentanzeige.',
        },
        Gauge: {
            props: z.object({ label: z.string(), value: z.number().nullable(), max: z.number() }),
            description: 'Gauge-Diagramm mit dynamischem Wert und Maximalwert.',
        },
        Chart: {
            props: z.object({
                label: z.string(),
                chartType: z.enum(['bar', 'line', 'pie']),
                points: z.array(z.object({ label: z.string(), value: z.number().nullable() })),
            }),
            description: 'Zeigt ein Diagramm.',
        },
        Scatter: {
            props: z.object({
                label: z.string(),
                points: z.array(z.object({ id: z.string(), x: z.number().nullable(), y: z.number().nullable() })),
            }),
            description: 'Ein Streudiagramm mit numerischen Koordinaten.',
        },
        FunctionGraph: {
            props: z.object({ label: z.string(), min: z.number(), max: z.number(), expression: z.string() }),
            description: 'Ein Graph aus einem mathematischen Ausdruck.',
        },
        Svg: {
            props: z.object({
                label: z.string(),
                width: z.number(),
                height: z.number(),
                shapes: z.custom<InteractiveSvgShape[]>(),
            }),
            description: 'Eine sichere SVG-Grafik aus geometrischen Formen.',
        },
    },
    actions: {},
});

const { registry } = defineRegistry(catalog, {
    components: {
        Stack: ({ children }) => <div className="space-y-5">{children}</div>,
        Columns: ({ props, children }) => (
            <div
                className="grid gap-4 sm:grid-cols-(--interactive-columns)"
                style={{ '--interactive-columns': `repeat(${props.columns}, minmax(0, 1fr))` } as React.CSSProperties}
            >
                {children}
            </div>
        ),
        Grid: ({ props, children }) => (
            <div
                className="grid gap-4 sm:grid-cols-(--interactive-columns)"
                style={{ '--interactive-columns': `repeat(${props.columns}, minmax(0, 1fr))` } as React.CSSProperties}
            >
                {children}
            </div>
        ),
        Info: ({ props, children }) => (
            <div className="space-y-2 rounded-md bg-muted p-4">
                <p className="text-sm font-semibold">{props.title}</p>
                {children}
            </div>
        ),
        Divider: () => <Separator className="bg-neutral-300 dark:bg-neutral-700" />,
        FlowStep: InteractiveFlowStep,
        FlowArrow: InteractiveFlowArrow,
        Heading: ({ props }) => <h3 className="text-base font-semibold">{props.text}</h3>,
        Text: ({ props }) => <p className="text-sm">{props.text}</p>,
        Slider: InteractiveSlider,
        NumberInput: InteractiveNumberInput,
        Switch: InteractiveSwitch,
        TextInput: InteractiveTextInput,
        DateInput: InteractiveDateInput,
        Checkbox: InteractiveCheckbox,
        Button: InteractiveButton,
        Select: InteractiveSelect,
        Quiz: InteractiveQuiz,
        TextQuiz: InteractiveTextQuiz,
        Cloze: InteractiveTextQuiz,
        MultiQuiz: InteractiveMultiQuiz,
        DataTable: InteractiveDataTable,
        Repeat: InteractiveRepeat,
        Result: InteractiveResult,
        DynamicText: InteractiveDynamicText,
        Progress: InteractiveProgress,
        Gauge: InteractiveGauge,
        Chart: InteractiveChart,
        Scatter: InteractiveScatter,
        FunctionGraph: InteractiveFunctionGraph,
        Svg: InteractiveSvg,
    },
});

export function InteractivePreview({ spec: value, schemaVersion }: { spec: unknown; schemaVersion: unknown }) {
    const { t: tEditor } = useTranslation('editor');

    const spec = schemaVersion === 1 ? parseInteractiveSpec(value) : null;
    if (!spec)
        return (
            <p role="alert" className="text-sm text-muted-foreground">
                {tEditor('couldNotDisplayTheInteractiveContent')}
            </p>
        );
    return (
        <JSONUIProvider
            key={JSON.stringify(spec)}
            registry={registry}
            initialState={spec.state}
            functions={interactiveFunctions}
        >
            <Renderer spec={spec} registry={registry} />
        </JSONUIProvider>
    );
}

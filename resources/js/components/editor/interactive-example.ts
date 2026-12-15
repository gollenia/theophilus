import { parseInteractiveSpec } from './interactive-schema.ts';

export const interactiveExample = {
    root: 'root',
    state: { value: 5 },
    elements: {
        root: { type: 'Stack', props: {}, children: ['slider', 'result'] },
        slider: {
            type: 'Slider',
            props: { label: 'Anzahl', min: 0, max: 10, step: 1, value: { $bindState: '/value' } },
        },
        result: {
            type: 'Result',
            props: {
                label: 'Das Doppelte',
                value: { $computed: 'multiply', args: { value: { $state: '/value' }, factor: 2 } },
            },
        },
    },
};

export const interactiveQuizExample = {
    root: 'root',
    state: { answer: '', textAnswer: '', gap: '', choices: [] },
    elements: {
        root: { type: 'Stack', props: {}, children: ['question', 'freeText', 'cloze', 'multi'] },
        question: {
            type: 'Quiz',
            props: {
                question: 'Wie viele Evangelien gibt es?',
                value: { $bindState: '/answer' },
                options: [
                    { value: '3', label: 'Drei' },
                    { value: '4', label: 'Vier' },
                    { value: '5', label: 'Fünf' },
                ],
                correct: '4',
            },
        },
        freeText: {
            type: 'TextQuiz',
            props: {
                question: 'In welcher Stadt wurde Jesus geboren?',
                value: { $bindState: '/textAnswer' },
                correct: 'Bethlehem',
            },
        },
        cloze: {
            type: 'Cloze',
            props: {
                question: 'Der Herr ist mein',
                suffix: '– Psalm 23',
                value: { $bindState: '/gap' },
                correct: 'Hirte',
            },
        },
        multi: {
            type: 'MultiQuiz',
            props: {
                question: 'Welche gehören zu den Evangelien?',
                value: { $bindState: '/choices' },
                options: [
                    { value: 'lukas', label: 'Lukas' },
                    { value: 'johannes', label: 'Johannes' },
                    { value: 'psalmen', label: 'Psalmen' },
                ],
                correct: ['lukas', 'johannes'],
            },
        },
    },
};

export const interactiveChartExample = {
    root: 'root',
    state: { value: 5 },
    elements: {
        root: { type: 'Stack', props: {}, children: ['slider', 'chart'] },
        slider: {
            type: 'Slider',
            props: { label: 'Wert verändern', min: 0, max: 10, step: 1, value: { $bindState: '/value' } },
        },
        chart: {
            type: 'Chart',
            props: {
                label: 'Vergleich',
                chartType: 'bar',
                points: [
                    { label: 'Gewählter Wert', value: { $state: '/value' } },
                    { label: 'Vergleich', value: 5 },
                ],
            },
        },
    },
};

export const interactiveInputsExample = {
    root: 'root',
    state: { amount: 3, enabled: true, option: 'a' },
    elements: {
        root: { type: 'Stack', props: {}, children: ['number', 'switch', 'select', 'result', 'message'] },
        number: {
            type: 'NumberInput',
            props: { label: 'Anzahl', min: 0, max: 10, step: 1, value: { $bindState: '/amount' } },
        },
        switch: { type: 'Switch', props: { label: 'Aktivieren', checked: { $bindState: '/enabled' } } },
        select: {
            type: 'Select',
            props: {
                label: 'Auswahl',
                value: { $bindState: '/option' },
                options: [
                    { value: 'a', label: 'Option A' },
                    { value: 'b', label: 'Option B' },
                ],
            },
        },
        result: {
            type: 'Result',
            props: {
                label: 'Das Doppelte',
                value: { $computed: 'multiply', args: { value: { $state: '/amount' }, factor: 2 } },
            },
        },
        message: {
            type: 'Text',
            props: { text: 'Der Schalter ist aktiv.' },
            visible: { $state: '/enabled', eq: true },
        },
    },
};

export const interactiveSvgExample = {
    root: 'root',
    state: { angle: 30 },
    elements: {
        root: { type: 'Stack', props: {}, children: ['slider', 'drawing'] },
        slider: {
            type: 'Slider',
            props: { label: 'Winkel', min: -90, max: 90, step: 1, value: { $bindState: '/angle' } },
        },
        drawing: {
            type: 'Svg',
            props: {
                label: 'Beweglicher Zeiger',
                width: 200,
                height: 200,
                shapes: [
                    { id: 'dial', type: 'circle', cx: 100, cy: 100, r: 75, stroke: 'neutral', strokeWidth: 2 },
                    {
                        id: 'needle',
                        type: 'line',
                        x1: 100,
                        y1: 100,
                        x2: 100,
                        y2: 35,
                        stroke: 'blue',
                        strokeWidth: 4,
                        rotation: { $state: '/angle' },
                    },
                    { id: 'center', type: 'circle', cx: 100, cy: 100, r: 4, fill: 'blue', stroke: 'none' },
                ],
            },
        },
    },
};

export const interactiveFunctionExample = {
    root: 'root',
    state: { factor: 1 },
    elements: {
        root: { type: 'Stack', props: {}, children: ['slider', 'graph'] },
        slider: {
            type: 'Slider',
            props: { label: 'Faktor', min: 0, max: 5, step: 0.1, value: { $bindState: '/factor' } },
        },
        graph: {
            type: 'FunctionGraph',
            props: {
                label: 'Parabel: Faktor × x²',
                min: -5,
                max: 5,
                expression: JSON.stringify({
                    $computed: 'multiply',
                    args: {
                        value: { $computed: 'pow', args: { value: { $state: '/x' }, factor: 2 } },
                        factor: { $state: '/factor' },
                    },
                }),
            },
        },
    },
};

export const parseInteractiveExample = parseInteractiveSpec;

export { interactiveFunctions } from './interactive-expressions.ts';

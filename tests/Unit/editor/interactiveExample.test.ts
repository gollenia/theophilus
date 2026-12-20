import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createStateStore, resolvePropValue, validateSpec } from '@json-render/core';
import {
    interactiveChartExample,
    interactiveExample,
    interactiveFunctions,
    interactiveQuizExample,
    interactiveSvgExample,
    parseInteractiveExample,
} from '../../../resources/js/components/editor/interactive-example.ts';

test('stored example binds the slider and recalculates through json-render', () => {
    const saved = JSON.parse(JSON.stringify(interactiveExample));
    const spec = parseInteractiveExample(saved);
    assert.ok(spec);
    assert.equal(validateSpec(spec).valid, true);
    const store = createStateStore(spec.state);
    const context = () => ({ stateModel: store.getSnapshot(), functions: interactiveFunctions });
    assert.equal(resolvePropValue(spec.elements.slider.props.value, context()), 5);
    assert.equal(resolvePropValue(spec.elements.result.props.value, context()), 10);
    store.set('/value', 8);
    assert.equal(resolvePropValue(spec.elements.slider.props.value, context()), 8);
    assert.equal(resolvePropValue(spec.elements.result.props.value, context()), 16);
    assert.equal(spec.state.value, 5);
});

test('quiz and chart examples are valid and react to their own state', () => {
    const quiz = parseInteractiveExample(interactiveQuizExample);
    const chart = parseInteractiveExample(interactiveChartExample);
    assert.ok(quiz);
    assert.ok(chart);
    const chartNode = chart.elements.chart;
    assert.equal(chartNode.type, 'Chart');
    if (chartNode.type !== 'Chart') return;
    assert.equal(resolvePropValue(chartNode.props.points, { stateModel: { value: 8 } })[0].value, 8);
});

test('SVG graphics accept bound geometry and reject unsafe elements and colors', () => {
    const example = structuredClone(interactiveSvgExample);
    const spec = parseInteractiveExample(example);
    assert.ok(spec);
    assert.equal(resolvePropValue(spec.elements.drawing.props.shapes[1].rotation, { stateModel: { angle: 45 } }), 45);
    example.elements.drawing.props.shapes[0].type = 'script';
    assert.equal(parseInteractiveExample(example), null);
    const unsafeColor = structuredClone(interactiveSvgExample);
    unsafeColor.elements.drawing.props.shapes[0].stroke = 'url(https://example.com)';
    assert.equal(parseInteractiveExample(unsafeColor), null);
});

test('supports the arithmetic functions and handles division by zero', () => {
    assert.equal(interactiveFunctions.add({ value: 6, factor: 2 }), 8);
    assert.equal(interactiveFunctions.subtract({ value: 6, factor: 2 }), 4);
    assert.equal(interactiveFunctions.divide({ value: 6, factor: 2 }), 3);
    assert.equal(interactiveFunctions.divide({ value: 6, factor: 0 }), null);
    assert.equal(interactiveFunctions.percent({ value: 200, factor: 10 }), 20);
});

test('nested mathematical and logical expressions are bounded and evaluated safely', () => {
    const example = structuredClone(interactiveExample);
    example.elements.result.props.value = {
        $computed: 'multiply',
        args: { value: { $computed: 'sqrt', args: { value: { $state: '/value' } } }, factor: 3 },
    };
    const spec = parseInteractiveExample(example);
    assert.ok(spec);
    assert.equal(
        resolvePropValue(spec.elements.result.props.value, {
            stateModel: { value: 9 },
            functions: interactiveFunctions,
        }),
        9,
    );
    assert.equal(interactiveFunctions.sqrt({ value: -1 }), null);
    assert.equal(interactiveFunctions.log({ value: 0 }), null);
    assert.equal(interactiveFunctions.pow({ value: 10, factor: 1000 }), null);
    assert.equal(interactiveFunctions.sum({ value: [1, 2, 3] }), 6);
    assert.equal(interactiveFunctions.average({ value: [1, 2, 3] }), 2);
});

test('number, switch and select inputs accept correctly typed independent state', () => {
    const spec = {
        root: 'root',
        state: { amount: 3, enabled: true, choice: 'a' },
        elements: {
            root: { type: 'Stack', props: {}, children: ['number', 'switch', 'select'] },
            number: {
                type: 'NumberInput',
                props: { label: 'Anzahl', min: 0, max: 10, step: 1, value: { $bindState: '/amount' } },
            },
            switch: { type: 'Switch', props: { label: 'Aktiv', checked: { $bindState: '/enabled' } } },
            select: {
                type: 'Select',
                props: {
                    label: 'Auswahl',
                    value: { $bindState: '/choice' },
                    options: [
                        { value: 'a', label: 'A' },
                        { value: 'b', label: 'B' },
                    ],
                },
            },
        },
    };
    assert.ok(parseInteractiveExample(spec));
    assert.equal(parseInteractiveExample({ ...spec, state: { ...spec.state, enabled: 'true' } }), null);
    assert.equal(parseInteractiveExample({ ...spec, state: { ...spec.state, choice: 'unknown' } }), null);
});

test('rejects invalid graph links, cycles and missing state', () => {
    const cycle = structuredClone(interactiveExample);
    cycle.elements.root.children = ['root'];
    assert.equal(parseInteractiveExample(cycle), null);
    const missing = structuredClone(interactiveExample);
    missing.elements.slider.props.value.$bindState = '/missing';
    assert.equal(parseInteractiveExample(missing), null);
    const prototype = structuredClone(interactiveExample);
    prototype.elements.slider.props.value.$bindState = '/constructor';
    assert.equal(parseInteractiveExample(prototype), null);
});

test('rejects unknown actions, expressions, components and invalid ranges', () => {
    const action = structuredClone(interactiveExample);
    Object.assign(action.elements.slider, { on: { press: { action: 'fetch' } } });
    assert.equal(parseInteractiveExample(action), null);
    const expression = structuredClone(interactiveExample);
    expression.elements.result.props.value.$computed = 'eval';
    assert.equal(parseInteractiveExample(expression), null);
    const component = structuredClone(interactiveExample);
    component.elements.slider.type = 'Html';
    assert.equal(parseInteractiveExample(component), null);
    const range = structuredClone(interactiveExample);
    range.state.value = 11;
    assert.equal(parseInteractiveExample(range), null);
});

test('accepts empty component props after Laravel decodes and re-encodes JSON', () => {
    const saved = structuredClone(interactiveExample);
    Object.assign(saved.elements.root, { props: [] });
    assert.deepEqual(parseInteractiveExample(saved)?.elements.root.props, {});
});

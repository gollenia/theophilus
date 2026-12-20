import assert from 'node:assert/strict';
import { test } from 'node:test';
import { resolvePropValue } from '@json-render/core';
import { interactiveFunctions } from '../../../resources/js/components/editor/interactive-expressions.ts';
import { parseInteractiveSpec } from '../../../resources/js/components/editor/interactive-schema.ts';

const spec = (node: object, state: Record<string, unknown> = {}) => ({ root: 'root', state, elements: { root: node } });

test('supports chained mathematics, logic and conditional expressions', () => {
    const condition = { $computed: 'greater', args: { value: { $state: '/n' }, factor: 0 } };
    const expression = {
        $computed: 'if',
        args: { value: condition, whenTrue: { $computed: 'sqrt', args: { value: { $state: '/n' } } }, whenFalse: 0 },
    };
    const parsed = parseInteractiveSpec(
        spec({ type: 'Result', props: { label: 'Ergebnis', value: expression } }, { n: 9 }),
    );
    assert.ok(parsed);
    const context = (n: number) => ({ stateModel: { n }, functions: interactiveFunctions });
    assert.equal(resolvePropValue(expression, context(9)), 3);
    assert.equal(resolvePropValue(expression, context(-1)), 0);
    assert.equal(interactiveFunctions.divide({ value: 1, factor: 0 }), null);
    assert.equal(interactiveFunctions.log({ value: -1 }), null);
    assert.equal(interactiveFunctions.average({ value: [] }), null);
    assert.equal(interactiveFunctions.mod({ value: 5, factor: 2 }), 1);
    assert.equal(interactiveFunctions.sin({ value: Math.PI / 2 }), 1);
    assert.equal(interactiveFunctions.cos({ value: 0 }), 1);
    assert.equal(interactiveFunctions.tan({ value: 0 }), 0);
    assert.equal(interactiveFunctions.exp({ value: 0 }), 1);
    assert.equal(interactiveFunctions.log10({ value: 100 }), 2);
    assert.equal(interactiveFunctions.round({ value: 1.234, factor: 2 }), 1.23);
    assert.equal(interactiveFunctions.abs({ value: -3 }), 3);
    assert.equal(interactiveFunctions.max({ value: -3, factor: 2 }), 2);
    assert.equal(interactiveFunctions.and({ value: true, factor: false }), false);
    assert.equal(interactiveFunctions.or({ value: true, factor: false }), true);
    assert.equal(interactiveFunctions.not({ value: false }), true);
});

test('allows bounded SVG shapes with dynamic color while rejecting external references', () => {
    const svg = {
        type: 'Svg',
        props: {
            label: 'Formen',
            width: 100,
            height: 100,
            shapes: [
                {
                    id: 'one',
                    type: 'ellipse',
                    cx: 50,
                    cy: 50,
                    rx: { $state: '/size' },
                    ry: 10,
                    fill: { $state: '/color' },
                },
                {
                    id: 'two',
                    type: 'polygon',
                    points: [
                        { x: 0, y: 0 },
                        { x: 20, y: { $state: '/size' } },
                    ],
                },
            ],
        },
    };
    assert.ok(parseInteractiveSpec(spec(svg, { size: 20, color: 'blue' })));
    const bad = structuredClone(svg);
    Object.assign(bad.props.shapes[0], { fill: 'url(https://example.com)' });
    assert.equal(parseInteractiveSpec(spec(bad, { size: 20, color: 'blue' })), null);
});

test('checks data tables, graph expressions and learning state', () => {
    const table = {
        type: 'DataTable',
        props: {
            label: 'Daten',
            rows: { $bindState: '/rows' },
            editable: true,
            columns: [{ key: 'name', label: 'Name' }],
        },
    };
    assert.ok(parseInteractiveSpec(spec(table, { rows: [{ name: 'A' }] })));
    assert.equal(
        parseInteractiveSpec(spec({ ...table, props: { ...table.props, rows: { $state: '/rows' } } }, { rows: [] })),
        null,
    );
    const graph = {
        type: 'FunctionGraph',
        props: {
            label: 'Quadrat',
            min: -5,
            max: 5,
            expression: JSON.stringify({ $computed: 'pow', args: { value: { $state: '/x' }, factor: 2 } }),
        },
    };
    assert.ok(parseInteractiveSpec(spec(graph)));
    assert.equal(parseInteractiveSpec(spec({ ...graph, props: { ...graph.props, expression: 'alert(1)' } })), null);
    const quiz = {
        type: 'MultiQuiz',
        props: {
            question: 'Frage',
            value: { $bindState: '/answers' },
            options: [
                { value: 'a', label: 'A' },
                { value: 'b', label: 'B' },
            ],
            correct: ['a'],
        },
    };
    assert.ok(parseInteractiveSpec(spec(quiz, { answers: [] })));
    assert.equal(parseInteractiveSpec(spec(quiz, { answers: ['c'] })), null);
});

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { resolvePropValue } from '@json-render/core';
import { interactiveFunctions } from '../../../resources/js/components/editor/interactive-expressions.ts';
import { parseInteractiveSpec } from '../../../resources/js/components/editor/interactive-schema.ts';

const reference = (key: string) => ({ $state: `/${key}` });
const binary = (operation: string, value: unknown, factor: unknown) => ({
    $computed: operation,
    args: { value, factor },
});
const list = binary('range', 0, reference('length'));
const doubled = {
    $computed: 'map',
    args: {
        value: list,
        expression: JSON.stringify(binary('multiply', reference('item'), reference('context'))),
        context: reference('multiplier'),
    },
};
const filtered = {
    $computed: 'filter',
    args: { value: doubled, expression: JSON.stringify(binary('greater', reference('item'), 3)) },
};
const total = {
    $computed: 'reduce',
    args: {
        value: filtered,
        initial: 0,
        expression: JSON.stringify(binary('add', reference('acc'), reference('item'))),
    },
};
const spec = {
    root: 'root',
    state: { length: 5, multiplier: 2 },
    elements: {
        root: { type: 'Stack', props: {}, children: ['list', 'total'] },
        list: { type: 'Repeat', props: { label: 'Ergebnisse', items: filtered } },
        total: { type: 'Result', props: { label: 'Summe', value: total } },
    },
};

test('range, map, filter and reduce compose with state and context', () => {
    assert.ok(parseInteractiveSpec(spec));
    const context = { stateModel: spec.state, functions: interactiveFunctions };
    assert.deepEqual(resolvePropValue(doubled, context), [0, 2, 4, 6, 8]);
    assert.deepEqual(resolvePropValue(filtered, context), [4, 6, 8]);
    assert.equal(resolvePropValue(total, context), 18);
    assert.equal(resolvePropValue(total, { ...context, stateModel: { length: 4, multiplier: 3 } }), 15);
});

test('random is reproducible and constants are numeric', () => {
    const context = { stateModel: {}, functions: interactiveFunctions };
    const random = { $computed: 'random', args: { value: 42 } };
    assert.equal(resolvePropValue(random, context), resolvePropValue(random, context));
    assert.notEqual(
        resolvePropValue(random, context),
        resolvePropValue({ $computed: 'random', args: { value: 43 } }, context),
    );
    assert.equal(resolvePropValue({ $computed: 'pi', args: {} }, context), Math.PI);
    assert.equal(resolvePropValue({ $computed: 'e', args: {} }, context), Math.E);
    assert.equal(resolvePropValue(binary('range', 0, 101), context), null);
});

test('rejects invalid iteration types, references and nested iterations', () => {
    const build = (items: unknown) => ({
        root: 'list',
        state: { items: [1, 2] },
        elements: { list: { type: 'Repeat', props: { label: 'Liste', items } } },
    });
    const operation = (expression: unknown) => ({
        $computed: 'map',
        args: { value: reference('items'), expression: JSON.stringify(expression) },
    });
    assert.equal(parseInteractiveSpec(build(operation(reference('missing')))), null);
    assert.equal(parseInteractiveSpec(build(operation(reference('acc')))), null);
    assert.equal(
        parseInteractiveSpec(
            build(operation({ $computed: 'map', args: { value: reference('items'), expression: '1' } })),
        ),
        null,
    );
    assert.equal(
        parseInteractiveSpec(build({ $computed: 'filter', args: { value: reference('items'), expression: '42' } })),
        null,
    );
});

test('constants remain valid when empty argument objects were stored as arrays', () => {
    const spec = {
        root: 'result',
        state: [],
        elements: { result: { type: 'Result', props: { label: 'Pi', value: { $computed: 'pi', args: [] } } } },
    };
    assert.ok(parseInteractiveSpec(spec));
});

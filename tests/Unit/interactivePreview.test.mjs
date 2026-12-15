import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { createStaticEditor, PlateStatic } from 'platejs/static';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';

const root = fileURLToPath(new URL('../..', import.meta.url));
const vite = await createServer({
    configFile: false,
    root,
    plugins: [react()],
    resolve: { alias: { '@': `${root}/resources/js` } },
    server: { middlewareMode: true, ws: false },
    optimizeDeps: { noDiscovery: true },
    appType: 'custom',
});
after(() => vite.close());

test('the actual renderer displays the saved example and rejects malformed content', async () => {
    const { InteractivePreview } = await vite.ssrLoadModule('/resources/js/components/editor/interactive-preview.tsx');
    const { interactiveExample } = await vite.ssrLoadModule('/resources/js/components/editor/interactive-example.ts');
    const html = renderToStaticMarkup(
        React.createElement(InteractivePreview, { spec: interactiveExample, schemaVersion: 1 }),
    );
    assert.match(html, /Anzahl/);
    assert.match(html, /Das Doppelte/);
    assert.match(html, /<strong>10<\/strong>/);
    assert.match(
        renderToStaticMarkup(React.createElement(InteractivePreview, { spec: {}, schemaVersion: 1 })),
        /kann nicht angezeigt werden/,
    );
});

test('the static Plate plugin displays a persisted interactive block', async () => {
    const { BaseInteractiveKit } = await vite.ssrLoadModule(
        '/resources/js/components/editor/static/interactive-base-kit.tsx',
    );
    const { interactiveExample } = await vite.ssrLoadModule('/resources/js/components/editor/interactive-example.ts');
    const value = JSON.parse(
        JSON.stringify([
            {
                id: 'example',
                type: 'interactive',
                schemaVersion: 1,
                spec: interactiveExample,
                children: [{ text: '' }],
            },
        ]),
    );
    const editor = createStaticEditor({ plugins: BaseInteractiveKit, value });
    const html = renderToStaticMarkup(React.createElement(PlateStatic, { editor }));
    assert.match(html, /Anzahl/);
    assert.match(html, /<strong>10<\/strong>/);
});

test('quiz and interactive chart examples render with the shared catalog', async () => {
    const { InteractivePreview } = await vite.ssrLoadModule('/resources/js/components/editor/interactive-preview.tsx');
    const { interactiveQuizExample, interactiveChartExample, interactiveInputsExample } = await vite.ssrLoadModule(
        '/resources/js/components/editor/interactive-example.ts',
    );
    const quiz = renderToStaticMarkup(
        React.createElement(InteractivePreview, { spec: interactiveQuizExample, schemaVersion: 1 }),
    );
    assert.match(quiz, /Wie viele Evangelien gibt es/);
    assert.match(quiz, /Vier/);
    const chart = renderToStaticMarkup(
        React.createElement(InteractivePreview, { spec: interactiveChartExample, schemaVersion: 1 }),
    );
    assert.match(chart, /Vergleich/);
    assert.doesNotMatch(chart, /kann nicht angezeigt werden/);
    const inputs = renderToStaticMarkup(
        React.createElement(InteractivePreview, { spec: interactiveInputsExample, schemaVersion: 1 }),
    );
    assert.match(inputs, /Aktivieren/);
    assert.match(inputs, /Auswahl/);
    assert.match(inputs, /<strong>6<\/strong>/);
    assert.match(inputs, /Der Schalter ist aktiv/);
    const switchedOff = structuredClone(interactiveInputsExample);
    switchedOff.state.enabled = false;
    const off = renderToStaticMarkup(React.createElement(InteractivePreview, { spec: switchedOff, schemaVersion: 1 }));
    assert.doesNotMatch(off, /Der Schalter ist aktiv/);
});

test('SVG renders declarative shapes with bound rotation', async () => {
    const { InteractivePreview } = await vite.ssrLoadModule('/resources/js/components/editor/interactive-preview.tsx');
    const { interactiveSvgExample } = await vite.ssrLoadModule(
        '/resources/js/components/editor/interactive-example.ts',
    );
    const html = renderToStaticMarkup(
        React.createElement(InteractivePreview, { spec: interactiveSvgExample, schemaVersion: 1 }),
    );
    assert.match(html, /Beweglicher Zeiger/);
    assert.match(html, /rotate\(30 100 100\)/);
    assert.match(html, /<circle/);
    assert.match(html, /<line/);
    const changed = structuredClone(interactiveSvgExample);
    changed.state.color = 'red';
    changed.state.angle = 45;
    changed.elements.drawing.props.shapes[1].stroke = { $state: '/color' };
    const updated = renderToStaticMarkup(React.createElement(InteractivePreview, { spec: changed, schemaVersion: 1 }));
    assert.match(updated, /rotate\(45 100 100\)/);
    assert.match(updated, /#ef4444/);
});

test('function graph and extended learning examples render', async () => {
    const { InteractivePreview } = await vite.ssrLoadModule('/resources/js/components/editor/interactive-preview.tsx');
    const { interactiveFunctionExample, interactiveQuizExample } = await vite.ssrLoadModule(
        '/resources/js/components/editor/interactive-example.ts',
    );
    const graph = renderToStaticMarkup(
        React.createElement(InteractivePreview, { spec: interactiveFunctionExample, schemaVersion: 1 }),
    );
    assert.match(graph, /Parabel/);
    assert.doesNotMatch(graph, /kann nicht angezeigt werden/);
    const quiz = renderToStaticMarkup(
        React.createElement(InteractivePreview, { spec: interactiveQuizExample, schemaVersion: 1 }),
    );
    assert.match(quiz, /Bethlehem|geboren/);
    assert.match(quiz, /Psalm 23/);
    assert.match(quiz, /Psalmen/);
});

test('data table and new inputs render with local bindings', async () => {
    const { InteractivePreview } = await vite.ssrLoadModule('/resources/js/components/editor/interactive-preview.tsx');
    const spec = {
        root: 'root',
        state: { rows: [{ name: 'Maria', amount: 3 }], text: '', selected: false },
        elements: {
            root: { type: 'Stack', props: {}, children: ['input', 'checkbox', 'table'] },
            input: { type: 'TextInput', props: { label: 'Name', value: { $bindState: '/text' } } },
            checkbox: { type: 'Checkbox', props: { label: 'Aktiv', checked: { $bindState: '/selected' } } },
            table: {
                type: 'DataTable',
                props: {
                    label: 'Tabelle',
                    rows: { $bindState: '/rows' },
                    editable: true,
                    columns: [
                        { key: 'name', label: 'Name' },
                        { key: 'amount', label: 'Wert' },
                    ],
                },
            },
        },
    };
    const html = renderToStaticMarkup(React.createElement(InteractivePreview, { spec, schemaVersion: 1 }));
    assert.match(html, /Aktiv/);
    assert.match(html, /Maria/);
    assert.match(html, /Tabelle/);
    assert.doesNotMatch(html, /kann nicht angezeigt werden/);
});

import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import i18n from 'i18next';
import { createStaticEditor, PlateStatic } from 'platejs/static';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { initReactI18next } from 'react-i18next';
import { createServer } from 'vite';
import editorMessages from '../../../resources/js/locales/de/editor.json' with { type: 'json' };

await i18n
    .use(initReactI18next)
    .init({ lng: 'de', resources: { de: { editor: editorMessages } }, interpolation: { escapeValue: false } });

const root = fileURLToPath(new URL('../../..', import.meta.url));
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

test('flow steps and connectors render in the interactive block', async () => {
    const { InteractivePreview } = await vite.ssrLoadModule('/resources/js/components/editor/interactive-preview.tsx');
    const spec = {
        root: 'flow',
        state: {},
        elements: {
            flow: { type: 'Stack', props: {}, children: ['input', 'arrow', 'indexes', 'right'] },
            input: { type: 'FlowStep', props: { title: 'Alle Artikel' } },
            arrow: { type: 'FlowArrow', props: { direction: 'down' } },
            indexes: { type: 'Columns', props: { columns: 2 }, children: ['fulltext', 'vector'] },
            fulltext: {
                type: 'FlowStep',
                props: { title: 'Volltextindex', description: 'Stichwortsuche', tone: 'neutral', align: 'left' },
            },
            vector: { type: 'FlowStep', props: { title: 'Vektorindex', tone: 'sky' } },
            right: { type: 'FlowArrow', props: { direction: 'right' } },
        },
    };
    const html = renderToStaticMarkup(React.createElement(InteractivePreview, { spec, schemaVersion: 1 }));
    assert.match(html, /Alle Artikel/);
    assert.match(html, /Volltextindex/);
    assert.match(html, /Stichwortsuche/);
    assert.match(html, /Vektorindex/);
    assert.match(html, /Weiter nach unten/);
    assert.match(html, /Weiter nach rechts/);
    assert.match(html, /bg-sky-50/);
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

test('progress displays the current computed percentage with a bounded accessible value', async () => {
    const { InteractivePreview } = await vite.ssrLoadModule('/resources/js/components/editor/interactive-preview.tsx');
    const spec = {
        root: 'progress',
        state: { done: 3 },
        elements: {
            progress: {
                type: 'Progress',
                props: { label: 'Fortschritt', value: { $state: '/done' }, max: 4, color: 'blue' },
            },
        },
    };
    const render = () => renderToStaticMarkup(React.createElement(InteractivePreview, { spec, schemaVersion: 1 }));
    let html = render();
    assert.match(html, /75\s*%/);
    assert.match(html, /role="progressbar"/);
    assert.match(html, /aria-valuenow="3"/);
    assert.match(html, /aria-valuemax="4"/);
    assert.match(html, /width:75%/);
    assert.match(html, /bg-blue-500/);
    spec.state.done = 8;
    html = render();
    assert.match(html, /aria-valuenow="4"/);
    assert.match(html, /width:100%/);
    spec.elements.progress.props.showValue = false;
    html = render();
    assert.doesNotMatch(html, />100\s*%<\/span>/);
    assert.match(html, /role="progressbar"/);
    spec.elements.progress.props.color = 'invalid';
    assert.match(render(), /kann nicht angezeigt werden/);
});

test('gauge uses a bound value and reports invalid calculations', async () => {
    const { InteractivePreview } = await vite.ssrLoadModule('/resources/js/components/editor/interactive-preview.tsx');
    const spec = {
        root: 'gauge',
        state: { amount: 25 },
        elements: {
            gauge: { type: 'Gauge', props: { label: 'Auslastung', value: { $state: '/amount' }, max: 100 } },
        },
    };
    const render = () => renderToStaticMarkup(React.createElement(InteractivePreview, { spec, schemaVersion: 1 }));
    assert.match(render(), /Auslastung: 25 von 100/);
    spec.state.amount = 70;
    assert.match(render(), /Auslastung: 70 von 100/);
    spec.elements.gauge.props.value = { $computed: 'divide', args: { value: 1, factor: 0 } };
    assert.match(render(), /Auslastung: –/);
    spec.elements.gauge.props.value = { $state: '/missing' };
    assert.match(render(), /kann nicht angezeigt werden/);
});

test('computed arrays render as dynamic lists', async () => {
    const { InteractivePreview } = await vite.ssrLoadModule('/resources/js/components/editor/interactive-preview.tsx');
    const expression = {
        $computed: 'map',
        args: {
            value: { $computed: 'range', args: { value: 1, factor: { $state: '/end' } } },
            expression: JSON.stringify({ $computed: 'multiply', args: { value: { $state: '/item' }, factor: 2 } }),
        },
    };
    const spec = {
        root: 'list',
        state: { end: 4 },
        elements: { list: { type: 'Repeat', props: { label: 'Ergebnisse', items: expression } } },
    };
    const render = () => renderToStaticMarkup(React.createElement(InteractivePreview, { spec, schemaVersion: 1 }));
    assert.match(render(), /<li>2<\/li><li>4<\/li><li>6<\/li>/);
    spec.state.end = 3;
    assert.match(render(), /<li>2<\/li><li>4<\/li>/);
    spec.state.end = 102;
    assert.match(render(), /Ergebnisse: –/);
});

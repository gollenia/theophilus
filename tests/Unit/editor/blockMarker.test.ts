import assert from 'node:assert/strict';
import path from 'node:path';
import { test } from 'node:test';
import i18n from 'i18next';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { initReactI18next } from 'react-i18next';
import { createServer } from 'vite';
import editorMessages from '../../../resources/js/locales/de/editor.json' with { type: 'json' };

await i18n
    .use(initReactI18next)
    .init({ lng: 'de', resources: { de: { editor: editorMessages } }, interpolation: { escapeValue: false } });

test('block markers validate and render in the static editor', async () => {
    const server = await createServer({
        configFile: false,
        server: { middlewareMode: true, ws: false },
        optimizeDeps: { noDiscovery: true },
        appType: 'custom',
        resolve: { alias: { '@': path.resolve('resources/js') } },
    });
    try {
        const { readBlockMarker } = await server.ssrLoadModule('/resources/js/components/editor/block-marker.tsx');
        const { BaseBlockMarker } = await server.ssrLoadModule(
            '/resources/js/components/editor/static/block-marker-base-kit.tsx',
        );
        const { BaseAnnotations, StaticAnnotationsContext, StaticMarginsContext } = await server.ssrLoadModule(
            '/resources/js/components/editor/static/annotation-base-kit.tsx',
        );
        const { BaseParagraphPlugin } = await import('platejs');
        const { createStaticEditor, PlateStatic } = await import('platejs/static');
        assert.deepEqual(
            readBlockMarker({
                type: 'p',
                children: [{ text: '' }],
                blockMarker: { type: 'emoji', icon: '📌', color: 'blue' },
            }),
            { type: 'emoji', icon: '📌', color: 'blue' },
        );
        assert.equal(
            readBlockMarker({
                type: 'p',
                children: [{ text: '' }],
                blockMarker: { type: 'lucide', icon: 'NotAnIcon' },
            }),
            null,
        );
        assert.deepEqual(
            readBlockMarker({
                type: 'p',
                children: [{ text: '' }],
                blockMarker: { type: 'emoji', icon: '📌', color: 'bad' },
            }),
            { type: 'emoji', icon: '📌' },
        );
        const editor = createStaticEditor({
            plugins: [BaseAnnotations, BaseBlockMarker, BaseParagraphPlugin],
            value: [
                {
                    id: 'one',
                    type: 'p',
                    blockMarker: { type: 'lucide', icon: 'Bookmark', color: 'blue' },
                    children: [{ text: 'Erster Block' }],
                },
                {
                    id: 'two',
                    type: 'p',
                    blockMarker: { type: 'emoji', icon: '📌' },
                    children: [{ text: 'Zweiter Block' }],
                },
                { id: 'three', type: 'p', children: [{ text: 'Ohne Marker' }] },
            ],
        });
        const html = renderToStaticMarkup(
            createElement(
                StaticMarginsContext.Provider,
                { value: true },
                createElement(
                    StaticAnnotationsContext.Provider,
                    {
                        value: [{ id: 1, block_id: 'one', body: 'Eine Randnotiz', annotation_color: 'yellow' }],
                    },
                    createElement(PlateStatic, { editor }),
                ),
            ),
        );
        for (const text of [
            'Erster Block',
            'Zweiter Block',
            'Ohne Marker',
            'Eine Randnotiz',
            'Blockmarker: Bookmark',
            'Blockmarker: 📌',
            'text-blue-900',
        ])
            assert.ok(html.includes(text), text);
    } finally {
        await server.close();
    }
});

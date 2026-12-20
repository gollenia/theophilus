import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createPlateEditor } from 'platejs/react';
import { createStaticEditor, PlateStatic } from 'platejs/static';
import { createServer } from 'vite';

test('inline formatting and colored tags are rendered in static documents', async () => {
    const server = await createServer({
        configFile: false,
        server: { middlewareMode: true, hmr: false, ws: false, watch: null },
        appType: 'custom',
        resolve: { alias: { '@': new URL('../../../resources/js', import.meta.url).pathname } },
    });
    try {
        const { BaseBasicMarksKit } = await server.ssrLoadModule(
            '/resources/js/components/editor/static/basic-marks-base-kit.tsx',
        );
        const editor = createStaticEditor({
            plugins: BaseBasicMarksKit,
            value: [
                {
                    type: 'p',
                    children: [
                        { text: 'oben', superscript: true },
                        { text: 'unten', subscript: true },
                        { text: 'code', code: true },
                        { text: 'Taste', kbd: true },
                        { text: 'Label', tagColor: 'blue' },
                    ],
                },
            ],
        });
        const html = renderToStaticMarkup(createElement(PlateStatic, { editor }));
        assert.match(html, /<sup[^>]*>.*?oben.*?<\/sup>/);
        assert.match(html, /<sub[^>]*>.*?unten.*?<\/sub>/);
        assert.match(html, /<code[^>]*>.*?code.*?<\/code>/);
        assert.match(html, /<kbd[^>]*>.*?Taste.*?<\/kbd>/);
        assert.match(html, /class="[^"]*bg-blue-100[^"]*"[^>]*>.*?Label/);
    } finally {
        await server.close();
    }
});

test('editor stores and removes a colored tag on selected text', async () => {
    const server = await createServer({
        configFile: false,
        server: { middlewareMode: true, hmr: false, ws: false, watch: null },
        appType: 'custom',
        resolve: { alias: { '@': new URL('../../../resources/js', import.meta.url).pathname } },
    });
    try {
        const { BasicMarksKit } = await server.ssrLoadModule(
            '/resources/js/components/editor/plugins/basic-marks-kit.tsx',
        );
        const editor = createPlateEditor({
            plugins: BasicMarksKit,
            value: [{ type: 'p', children: [{ text: 'Tag' }] }],
        });
        editor.tf.select({ anchor: { path: [0, 0], offset: 0 }, focus: { path: [0, 0], offset: 3 } });
        editor.tf.addMarks({ tagColor: 'blue' });
        assert.equal(editor.children[0].children[0].tagColor, 'blue');
        editor.tf.addMarks({ tagColor: 'rose' });
        assert.equal(editor.children[0].children[0].tagColor, 'rose');
        editor.tf.removeMark('tagColor');
        assert.equal(editor.children[0].children[0].tagColor, undefined);
    } finally {
        await server.close();
    }
});

test('enter ends a tag and starts a new block without carrying its color', async () => {
    const server = await createServer({
        configFile: false,
        server: { middlewareMode: true, hmr: false, ws: false, watch: null },
        appType: 'custom',
        resolve: { alias: { '@': new URL('../../../resources/js', import.meta.url).pathname } },
    });
    try {
        const { BasicMarksKit } = await server.ssrLoadModule(
            '/resources/js/components/editor/plugins/basic-marks-kit.tsx',
        );
        for (const offset of [2, 4]) {
            const editor = createPlateEditor({
                plugins: BasicMarksKit,
                value: [{ type: 'p', children: [{ text: 'Test', tagColor: 'blue', bold: true }] }],
            });
            editor.tf.select({ path: [0, 0], offset });
            editor.tf.insertBreak();
            editor.tf.insertText('Neu');
            assert.equal(editor.children.length, 2);
            assert.equal(editor.children[0].children[0].tagColor, 'blue');
            assert.equal(editor.children[1].children[0].text, 'Neu');
            assert.equal(editor.children[1].children[0].tagColor, undefined);
            assert.equal(editor.children[1].children[0].bold, true);
            if (offset === 2) assert.equal(editor.children[1].children[1].tagColor, 'blue');
        }
    } finally {
        await server.close();
    }
});

import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import inertia from '@inertiajs/vite';
import { wayfinder } from '@laravel/vite-plugin-wayfinder';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import laravel from 'laravel-vite-plugin';
import { defineConfig, type Plugin } from 'vite';

function serviceWorkerVersion(): Plugin {
    return {
        name: 'theophilus-service-worker-version',
        apply: 'build',
        generateBundle(_options, bundle) {
            const hash = createHash('sha256');
            for (const name of Object.keys(bundle).sort()) hash.update(name);
            const entry = Object.values(bundle).find(
                (output) => output.type === 'chunk' && output.facadeModuleId?.endsWith('/resources/js/app.tsx'),
            );
            if (!entry || entry.type !== 'chunk') this.error('The application entry was not built.');
            const files = Object.values(bundle)
                .filter((output) => output.fileName.startsWith('assets/') && /\.(?:js|css)$/.test(output.fileName))
                .filter((output) => output.type !== 'chunk' || !output.facadeModuleId?.endsWith('.css'))
                .map((output) => output.fileName)
                .sort();
            if (!files.includes(entry.fileName))
                this.error('The application entry is missing from the offline assets.');
            this.emitFile({
                type: 'asset',
                fileName: 'service-worker-version.js',
                source: `self.THEOPHILUS_ASSETS = ${JSON.stringify({ version: hash.digest('hex'), files: files.map((file) => `/build/${file}`) })};`,
            });
        },
    };
}

export default defineConfig({
    build: {
        emptyOutDir: false,
    },
    plugins: [
        laravel({
            input: ['resources/css/app.css', 'resources/js/app.tsx'],
            refresh: true,
        }),
        react(),
        inertia(),
        wayfinder(),
        {
            name: 'ingredient-icons',
            configureServer() {
                execFileSync(process.execPath, ['scripts/update-ingredients.mjs']);
            },
            writeBundle() {
                execFileSync(process.execPath, ['scripts/update-ingredients.mjs']);
            },
        },
        tailwindcss(),
        serviceWorkerVersion(),
    ],
    resolve: {
        alias: {
            '@': '/resources/js',
        },
    },
    server: {
        watch: {
            ignored: ['**/storage/framework/views/**'],
        },
    },
});

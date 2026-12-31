import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import inertia from '@inertiajs/vite';
import { wayfinder } from '@laravel/vite-plugin-wayfinder';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import laravel from 'laravel-vite-plugin';
import { defineConfig, type Plugin } from 'vite';
import { releaseNotes } from './scripts/release-notes.ts';

function serviceWorkerVersion(): Plugin {
    return {
        name: 'theophilus-service-worker-version',
        apply: 'build',
        generateBundle(_options, bundle) {
            const release = releaseNotes(process.env.THEOPHILUS_VERSION, readFileSync('CHANGELOG.md', 'utf8'));
            const source = JSON.stringify(release);
            this.emitFile({ type: 'asset', fileName: 'release.json', source });
            const hash = createHash('sha256').update(source);
            for (const name of Object.keys(bundle).sort()) hash.update(name);
            const entry = Object.values(bundle).find(
                (output) => output.type === 'chunk' && output.facadeModuleId?.endsWith('/resources/js/app.tsx'),
            );
            if (entry?.type !== 'chunk') this.error('The application entry was not built.');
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
                source: `self.THEOPHILUS_ASSETS = ${JSON.stringify({ version: hash.digest('hex'), entry: `/build/${entry.fileName}`, release, files: files.map((file) => `/build/${file}`) })};`,
            });
        },
    };
}

function buildCatalogs() {
    execFileSync(process.execPath, ['scripts/update-ingredients.mjs']);
    execFileSync(process.execPath, ['scripts/build-countries.mjs']);
}

export default defineConfig({
    define: {
        'import.meta.env.THEOPHILUS_VERSION': JSON.stringify(process.env.THEOPHILUS_VERSION ?? ''),
    },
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
            name: 'catalog-assets',
            configureServer: buildCatalogs,
            writeBundle: buildCatalogs,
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

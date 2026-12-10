import { fileURLToPath } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';

export default defineConfig(({ mode }) => {
    const appUrl = loadEnv(mode, process.cwd(), '').APP_URL ?? '';
    return {
        root: fileURLToPath(new URL('./resources/landing', import.meta.url)),
        plugins: [
            react(),
            tailwindcss(),
            {
                name: 'landing-app-url',
                configureServer(server) {
                    server.middlewares.use('/runtime-config.js', (_request, response) => {
                        response.setHeader('Content-Type', 'application/javascript');
                        response.setHeader('Cache-Control', 'no-store');
                        response.end(`window.THEOPHILUS_APP_URL = ${JSON.stringify(appUrl)};`);
                    });
                },
            },
        ],
        resolve: {
            alias: { '@': fileURLToPath(new URL('./resources/js', import.meta.url)) },
        },
        build: {
            outDir: fileURLToPath(new URL('./dist/landing', import.meta.url)),
            emptyOutDir: true,
        },
    };
});

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createServer } from 'vite';

test('landing development server serves the entry as JavaScript and supplies APP_URL', async () => {
    const previousAppUrl = process.env.APP_URL;
    process.env.APP_URL = 'https://landing-dev-test.invalid';
    const server = await createServer({
        configFile: 'vite.landing.config.ts',
        server: { host: '127.0.0.1', port: 0, strictPort: true },
    });
    try {
        await server.listen();
        const address = server.httpServer?.address();
        assert.ok(address && typeof address !== 'string');
        const baseUrl = `http://127.0.0.1:${address.port}`;
        const html = await (await fetch(baseUrl)).text();
        const entry = html.match(/<script type="module" src="([^"]*main\.tsx)"/);
        assert.ok(entry);
        const module = await fetch(new URL(entry[1], baseUrl));
        assert.equal(module.status, 200);
        assert.match(module.headers.get('content-type') ?? '', /javascript/);
        const config = await (await fetch(`${baseUrl}/runtime-config.js`)).text();
        assert.match(config, /https:\/\/landing-dev-test\.invalid/);
    } finally {
        await server.close();
        if (previousAppUrl === undefined) delete process.env.APP_URL;
        else process.env.APP_URL = previousAppUrl;
    }
});

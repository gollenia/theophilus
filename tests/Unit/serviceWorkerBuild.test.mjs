import assert from 'node:assert/strict';
import { access, readFile } from 'node:fs/promises';
import { test } from 'node:test';
import vm from 'node:vm';

test('the offline asset list covers every JavaScript and CSS file in the current Vite manifest', async () => {
    const manifest = JSON.parse(await readFile('public/build/manifest.json', 'utf8'));
    const workerVersion = await readFile('public/build/service-worker-version.js', 'utf8');
    const scope = { self: {} };
    vm.runInNewContext(workerVersion, scope);
    const cached = new Set(scope.self.THEOPHILUS_ASSETS.files);
    const expected = new Set();
    for (const entry of Object.values(manifest)) {
        for (const file of [entry.file, ...(entry.css ?? []), ...(entry.assets ?? [])]) {
            if (file && /^assets\/.*\.(?:js|css)$/.test(file)) expected.add(`/build/${file}`);
        }
    }
    assert.ok(expected.size > 1);
    for (const file of expected) assert.ok(cached.has(file), `${file} fehlt im Offline-Cache`);
    for (const file of cached) await access(`public${file}`);
    assert.ok([...cached].some((file) => file.includes('maplibre-gl-worker')));
    assert.equal('offline' in scope.self.THEOPHILUS_ASSETS, false);
});

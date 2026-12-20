import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';

test('the application exposes an installable manifest with matching app and maskable icons', async () => {
    const manifest = JSON.parse(await readFile(new URL('../../../public/manifest.json', import.meta.url), 'utf8'));
    const html = await readFile(new URL('../../../resources/views/app.blade.php', import.meta.url), 'utf8');

    assert.match(html, /rel="manifest" href="\/manifest\.json"/);
    assert.equal(manifest.id, '/');
    assert.equal(manifest.scope, '/');
    assert.equal(manifest.start_url, '/workspaces');
    assert.equal(manifest.display, 'standalone');

    for (const [size, purpose] of [[192, 'any'], [512, 'any'], [512, 'maskable']]) {
        const icon = manifest.icons.find((entry) => entry.sizes === `${size}x${size}` && entry.purpose === purpose);
        assert.ok(icon, `Missing ${size}px ${purpose} icon`);
        assert.equal(icon.type, 'image/png');
        const png = await readFile(new URL(`../../../public${icon.src}`, import.meta.url));
        assert.equal(png.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
        assert.equal(png.readUInt32BE(16), size);
        assert.equal(png.readUInt32BE(20), size);
    }
});

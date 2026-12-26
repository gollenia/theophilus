import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';

test('clean builds require reviewed ingredient IDs and preserve retired entries and icons', (t) => {
    const cwd = mkdtempSync(join(tmpdir(), 'ingredients-'));
    t.after(() => rmSync(cwd, { recursive: true, force: true }));
    const archive = join(cwd, 'resources/catalogs/ingredients');
    const source = join(cwd, 'node_modules/@ingredient-icons/core');
    const previous = join(cwd, 'previous');
    for (const dir of [archive, previous, join(source, 'icons/webp/64')]) mkdirSync(dir, { recursive: true });
    copyFileSync('scripts/update-ingredients.mjs', join(cwd, 'update.mjs'));
    const run = (...args) => spawnSync(process.execPath, ['update.mjs', ...args], { cwd, encoding: 'utf8' });
    const write = (dir, entries) =>
        writeFileSync(join(dir, 'catalog.json'), JSON.stringify({ release: 'test', license: 'CC0-1.0', entries }));
    for (const file of ['LICENSE-ICONS', 'NOTICE']) writeFileSync(join(source, file), 'test');
    writeFileSync(join(archive, 'ids.json'), '["apple","pear"]');
    writeFileSync(join(archive, 'retired.json'), '{}');
    write(source, { apple: {} });
    assert.match(run().stderr, /Ingredient IDs changed/);
    assert.equal(existsSync(join(cwd, 'public/build')), false);
    write(previous, { apple: {} });
    assert.match(run(previous).stderr, /Previous catalog does not match/);
    const pear = { names: { en: { name: 'Pear' } } };
    write(previous, { apple: {}, pear });
    writeFileSync(join(previous, 'pear.webp'), 'image');
    assert.equal(run(previous).status, 0);
    assert.deepEqual(JSON.parse(readFileSync(join(archive, 'retired.json'))), { pear });
    assert.equal(readFileSync(join(archive, 'pear.webp'), 'utf8'), 'image');
    assert.equal(run().status, 0);
    write(source, { apple: {}, Pear: {} });
    assert.match(run().stderr, /Conflicting ingredient ID/);
    write(source, { apple: {}, pear });
    assert.match(run().stderr, /Review reused ID/);
});

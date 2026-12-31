import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';

const source = dirname(createRequire(import.meta.url).resolve('@ingredient-icons/core/catalog.json'));
const dest = 'public/build/ingredients';
const archive = 'resources/catalogs/ingredients';
const read = (file) => JSON.parse(readFileSync(file, 'utf8'));
const next = read(join(source, 'catalog.json'));
if (!next.release || next.license !== 'CC0-1.0' || !Object.keys(next.entries).length) throw Error('Invalid catalog');
const retired = read(join(archive, 'retired.json'));
for (const id of Object.keys(retired)) {
    if (Object.hasOwn(next.entries, id)) throw Error(`Review reused ID: ${id}`);
}
// The committed ID list is available even when Vite has emptied public/build.
const manifest = join(archive, 'ids.json');
const expected = read(manifest);
const ids = Object.keys(next.entries).sort();
const previous = process.argv[2];
const matches = (keys) => JSON.stringify(keys) === JSON.stringify(expected);
const reserved = new Map(Object.keys(retired).map((id) => [id.toLowerCase(), id]));
for (const id of [...expected, ...ids]) {
    const folded = id.toLowerCase();
    if (reserved.has(folded) && reserved.get(folded) !== id) throw Error(`Conflicting ingredient ID: ${id}`);
    reserved.set(folded, id);
}
if (previous) {
    const old = read(join(previous, 'catalog.json')).entries;
    if (!matches(Object.keys(old).sort())) throw Error('Previous catalog does not match the committed ingredient IDs');
    for (const id of expected) {
        if (Object.hasOwn(next.entries, id)) continue;
        retired[id] = old[id];
        const icon = join(previous, `${id}.webp`);
        if (existsSync(icon)) copyFileSync(icon, join(archive, `${id}.webp`));
    }
    writeFileSync(join(archive, 'retired.json'), `${JSON.stringify(retired, null, 2)}\n`);
    writeFileSync(manifest, `${JSON.stringify(ids, null, 2)}\n`);
} else if (!matches(ids)) {
    throw Error(
        'Ingredient IDs changed. Run node scripts/update-ingredients.mjs <previous-build-directory> before building.',
    );
}
mkdirSync(dest, { recursive: true });
for (const dir of [join(source, 'icons/webp/64'), archive]) {
    for (const file of readdirSync(dir).filter((file) => file.endsWith('.webp')))
        copyFileSync(join(dir, file), join(dest, file));
}
for (const file of ['catalog.json', 'LICENSE-ICONS', 'NOTICE']) copyFileSync(join(source, file), join(dest, file));

const revision = createHash('sha256')
    .update(String(next.release))
    .update(readFileSync(join(dest, 'catalog.json')))
    .update(readFileSync(join(archive, 'retired.json')))
    .digest('hex');
writeFileSync(join(dest, 'revision.txt'), revision);

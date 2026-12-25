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
    if (Object.hasOwn(next.entries, id)) throw Error('Review reused ID: ' + id);
}
// On upgrades compare against the previous installed version, even in a clean checkout.
const previous = process.argv[2] || (existsSync(join(dest, 'catalog.json')) ? dest : null);
if (previous) {
    for (const [id, entry] of Object.entries(read(join(previous, 'catalog.json')).entries)) {
        if (Object.hasOwn(next.entries, id) || Object.hasOwn(retired, id)) continue;
        if (!process.argv[2])
            throw Error('Review retired ingredient ' + id + ' with node scripts/update-ingredients.mjs ' + dest);
        retired[id] = entry;
        const icon = join(previous, id + '.webp');
        if (existsSync(icon)) copyFileSync(icon, join(archive, id + '.webp'));
    }
    if (process.argv[2]) writeFileSync(join(archive, 'retired.json'), JSON.stringify(retired, null, 2) + '\n');
}
mkdirSync(dest, { recursive: true });
for (const dir of [join(source, 'icons/webp/64'), archive]) {
    for (const file of readdirSync(dir).filter((file) => file.endsWith('.webp')))
        copyFileSync(join(dir, file), join(dest, file));
}
for (const file of ['catalog.json', 'LICENSE-ICONS', 'NOTICE']) copyFileSync(join(source, file), join(dest, file));

import { createHash } from 'node:crypto';
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const source = 'node_modules/flag-icons';
const dest = 'public/build/countries';
const countries = JSON.parse(readFileSync(join(source, 'country.json'), 'utf8')).filter((item) => item.iso);
const ids = countries.map(({ code }) => code.toUpperCase()).sort();
const expected = JSON.parse(readFileSync('resources/catalogs/countries/ids.json', 'utf8'));
if (JSON.stringify(ids) !== JSON.stringify(expected)) {
    throw Error(
        'Country codes changed. Review the ISO codes and preserve retired references before updating ids.json.',
    );
}

const de = new Intl.DisplayNames('de', { type: 'region' });
const en = new Intl.DisplayNames('en', { type: 'region' });
const entries = {};
mkdirSync(dest, { recursive: true });
for (const country of countries) {
    const code = country.code.toUpperCase();
    entries[code] = { de: de.of(code), en: en.of(code), original: country.name };
    copyFileSync(join(source, country.flag_4x3), join(dest, `${code}.svg`));
}
copyFileSync(join(source, 'LICENSE'), join(dest, 'LICENSE'));
writeFileSync(join(dest, 'catalog.json'), JSON.stringify(entries));

const revision = createHash('sha256')
    .update(String(JSON.parse(readFileSync(join(source, 'package.json'), 'utf8')).version))
    .update(readFileSync(join(dest, 'catalog.json')))
    .digest('hex');
writeFileSync(join(dest, 'revision.txt'), revision);

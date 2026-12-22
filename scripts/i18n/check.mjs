import { readdirSync, readFileSync } from 'node:fs';
import { compareCatalogs, inspectCatalog } from './catalog.mjs';

const root = 'resources/js/locales';
function load(locale) {
    const dir = `${root}/${locale}`;
    const tree = Object.fromEntries(
        readdirSync(dir)
            .filter((name) => name.endsWith('.json'))
            .map((name) => [name.slice(0, -5), JSON.parse(readFileSync(`${dir}/${name}`, 'utf8'))]),
    );
    return inspectCatalog(tree, locale);
}
const source = load('de');
for (const locale of new Set(['en', ...readdirSync(root)])) compareCatalogs(source, load(locale));

function landing(locale) {
    return inspectCatalog(JSON.parse(readFileSync(`resources/landing/locales/${locale}.json`, 'utf8')), locale);
}
compareCatalogs(landing('de'), landing('en'));

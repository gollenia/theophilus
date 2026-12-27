import type { CatalogItem } from './catalog';

function normalize(value: string) {
    return value.trim().normalize('NFC').toLowerCase();
}

function rank(item: CatalogItem, query: string) {
    if (!query) return 0;
    let best = Infinity;
    for (const term of item.search ?? [item.name]) {
        const name = normalize(term);
        if (name === query) return 0;
        const index = name.indexOf(query);
        if (index < 0) continue;
        if (index === 0 || name.split(/[^\p{L}\p{N}]+/u).some((word) => word.startsWith(query))) best = 1;
        else best = Math.min(best, 2);
    }
    if (best !== Infinity) return best;
    if (normalize(item.code).includes(query) || item.otherNames?.some((name) => normalize(name).includes(query)))
        return 3;
    return Infinity;
}

export function searchCatalogItems<T extends CatalogItem>(items: T[], search: string, language: string): T[] {
    const query = normalize(search);
    const collator = new Intl.Collator(language);
    return items
        .map((item) => ({ item, score: rank(item, query) }))
        .filter(({ score }) => Number.isFinite(score))
        .sort((a, b) => a.score - b.score || collator.compare(a.item.name, b.item.name))
        .map(({ item }) => item);
}

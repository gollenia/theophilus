export function inspectCatalog(tree, locale) {
    const keys = new Map();
    function visit(value, path) {
        if (typeof value === 'string' && value.trim()) {
            const placeholders = [...value.matchAll(/{{-?\s*([^},\s]+)/g)].map((match) => match[1]).sort();
            keys.set(path, placeholders.join(','));
        } else if (value && typeof value === 'object' && !Array.isArray(value) && Object.keys(value).length) {
            for (const [name, child] of Object.entries(value)) visit(child, path ? `${path}.${name}` : name);
        } else throw new Error(`Empty or invalid translation: ${locale} ${path}`);
    }
    visit(tree, '');
    for (const key of keys.keys()) {
        const base = key.replace(/_(one|two|few|many|other)$/, '');
        if (base === key) continue;
        const categories = new Intl.PluralRules(locale).resolvedOptions().pluralCategories;
        for (const category of categories) {
            if (!keys.has(`${base}_${category}`)) throw new Error(`Missing plural: ${locale} ${base}_${category}`);
        }
    }
    return keys;
}

export function compareCatalogs(source, target) {
    for (const key of new Set([...source.keys(), ...target.keys()])) {
        if (source.get(key) !== target.get(key)) throw new Error(`Missing key or mismatched placeholders: ${key}`);
    }
}

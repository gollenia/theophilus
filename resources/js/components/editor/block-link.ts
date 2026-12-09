export type ArticleReference = { publicId: string; block?: string };

export function parseArticleLink(value: string): ArticleReference | null {
    try {
        const url = new URL(value, window.location.origin);
        if (url.origin !== window.location.origin) return null;
        const modern = url.pathname.match(/^\/d\/([A-Za-z0-9_-]{22})\/?$/);
        if (!modern) return null;
        if (url.hash && !url.hash.startsWith('#b=')) return null;
        const block = url.hash ? decodeURIComponent(url.hash.slice(3)) : undefined;
        if (url.hash && !block) return null;
        return { publicId: modern[1], ...(block ? { block } : {}) };
    } catch {
        return null;
    }
}

export function parseBlockLink(value: string): (ArticleReference & { block: string }) | null {
    const reference = parseArticleLink(value);
    return reference?.block ? { ...reference, block: reference.block } : null;
}

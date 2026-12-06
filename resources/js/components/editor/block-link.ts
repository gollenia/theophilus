export function parseArticleLink(value: string): { workspace: string; article: number; block?: string } | null {
    try {
        const url = new URL(value, window.location.origin);
        if (url.origin !== window.location.origin) return null;
        const match = url.pathname.match(/^\/workspaces\/([^/]+)\/articles\/(\d+)\/?$/);
        if (!match) return null;
        if (url.hash && !url.hash.startsWith('#block=')) return null;
        const block = url.hash ? decodeURIComponent(url.hash.slice(7)) : undefined;
        if (url.hash && !block) return null;
        return { workspace: decodeURIComponent(match[1]), article: Number(match[2]), ...(block ? { block } : {}) };
    } catch {
        return null;
    }
}

export function parseBlockLink(value: string): { workspace: string; article: number; block: string } | null {
    const reference = parseArticleLink(value);
    return reference?.block ? { ...reference, block: reference.block } : null;
}

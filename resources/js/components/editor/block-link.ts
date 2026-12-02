export function parseBlockLink(value: string): { workspace: string; article: number; block: string } | null {
    try {
        const url = new URL(value, window.location.origin);
        if (url.origin !== window.location.origin) return null;
        const match = url.pathname.match(/^\/workspaces\/([^/]+)\/articles\/(\d+)\/?$/);
        if (!match || !url.hash.startsWith('#block=')) return null;
        const block = decodeURIComponent(url.hash.slice(7));
        if (!block) return null;
        return { workspace: decodeURIComponent(match[1]), article: Number(match[2]), block };
    } catch {
        return null;
    }
}

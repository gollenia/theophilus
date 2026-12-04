export function youtubeVideoId(value: unknown): string | null {
    if (typeof value !== 'string') return null;
    try {
        const url = new URL(value.trim());
        if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
        const host = url.hostname.toLowerCase();
        let id: string | null = null;
        if (host === 'youtu.be') id = url.pathname.match(/^\/([^/]+)\/?$/)?.[1] ?? null;
        else if (
            [
                'youtube.com',
                'www.youtube.com',
                'm.youtube.com',
                'www.youtube-nocookie.com',
                'youtube-nocookie.com',
            ].includes(host)
        ) {
            if (url.pathname === '/watch') id = url.searchParams.get('v');
            else id = url.pathname.match(/^\/(?:embed|shorts|live)\/([^/]+)\/?$/)?.[1] ?? null;
        }
        return id && /^[a-zA-Z0-9_-]{11}$/.test(id) ? id : null;
    } catch {
        return null;
    }
}

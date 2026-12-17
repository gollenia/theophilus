export function bookmarkUrl(input: string): string | null {
    const value = input.trim();
    if (!value) return null;
    try {
        if (/^(?:javascript|data|file|mailto):/i.test(value)) return null;
        const hasScheme = /^[a-z][a-z\d+.-]*:/i.test(value);
        const hasPort = /^[^/:?#]+:\d+(?:[/?#]|$)/.test(value);
        const candidate = hasScheme && !hasPort ? value : `https://${value}`;
        const parsed = new URL(candidate);
        if (!['http:', 'https:'].includes(parsed.protocol) || !parsed.hostname || parsed.username || parsed.password)
            return null;
        return parsed.href;
    } catch {
        return null;
    }
}

export function bookmarkLabel(url: string, title?: string | null): string {
    if (title?.trim()) return title.trim();
    try {
        return new URL(url).hostname;
    } catch {
        return url;
    }
}

export function bookmarkFavicon(url: string): string {
    return `${new URL(url).origin}/favicon.ico`;
}

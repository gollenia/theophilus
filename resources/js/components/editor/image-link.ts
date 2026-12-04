export function imageLinkUrl(value: unknown): string | null {
    if (typeof value !== 'string') return null;
    const url = value.trim();
    if (
        !url ||
        Array.from(url).some((character) => {
            const code = character.charCodeAt(0);
            return code <= 31 || code === 127;
        })
    )
        return null;
    if ((url.startsWith('/') && !url.startsWith('//') && !url.startsWith('/\\')) || url.startsWith('#')) return url;
    try {
        const parsed = new URL(url);
        return parsed.protocol === 'https:' || parsed.protocol === 'http:' ? parsed.href : null;
    } catch {
        return null;
    }
}

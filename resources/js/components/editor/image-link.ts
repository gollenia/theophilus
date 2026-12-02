export function imageLinkUrl(value: unknown): string | null {
    if (typeof value !== 'string') return null;
    const url = value.trim();
    if (!url || /[\u0000-\u001f\u007f]/.test(url)) return null;
    if ((url.startsWith('/') && !url.startsWith('//') && !url.startsWith('/\\')) || url.startsWith('#')) return url;
    try {
        const parsed = new URL(url);
        return parsed.protocol === 'https:' || parsed.protocol === 'http:' ? parsed.href : null;
    } catch {
        return null;
    }
}

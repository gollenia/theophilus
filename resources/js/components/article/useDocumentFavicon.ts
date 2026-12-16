import { useEffect } from 'react';
import { documentFavicon } from './documentFavicon';

export function useDocumentFavicon(
    article: { icon?: string | null; icon_type?: string | null; updated_at?: string | null },
    uploadUrl: string,
    fallback: 'document' | 'collection' = 'document',
): void {
    const { icon, icon_type, updated_at } = article;

    useEffect(() => {
        const links = Array.from(document.querySelectorAll<HTMLLinkElement>('link[rel="icon"]'));
        const originals = links.map((link) => ({
            link,
            href: link.getAttribute('href'),
            type: link.getAttribute('type'),
            sizes: link.getAttribute('sizes'),
        }));
        const favicon = documentFavicon({ icon, icon_type, updated_at }, uploadUrl, fallback);

        for (const { link } of originals) {
            link.dataset.documentFavicon = 'true';
            link.href = favicon;
            link.removeAttribute('type');
            link.removeAttribute('sizes');
        }

        return () => {
            for (const { link, href, type, sizes } of originals) {
                delete link.dataset.documentFavicon;
                for (const [name, value] of Object.entries({ href, type, sizes })) {
                    if (value === null) link.removeAttribute(name);
                    else link.setAttribute(name, value);
                }
            }
            document.dispatchEvent(new Event('theophilus:refresh-favicon'));
        };
    }, [icon, icon_type, updated_at, uploadUrl, fallback]);
}

import { Database, FileText, icons } from 'lucide-react';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

type DocumentIcon = { icon?: string | null; icon_type?: string | null; updated_at?: string | null };

export function documentFavicon(
    article: DocumentIcon,
    uploadUrl: string,
    fallback: 'document' | 'collection' = 'document',
): string {
    if (article.icon_type === 'upload') {
        const separator = uploadUrl.includes('?') ? '&' : '?';
        return `${uploadUrl}${separator}v=${encodeURIComponent(article.updated_at ?? '')}`;
    }

    let svg: string;
    if (article.icon_type === 'emoji' && article.icon) {
        svg = renderToStaticMarkup(
            createElement(
                'svg',
                { xmlns: 'http://www.w3.org/2000/svg', viewBox: '0 0 64 64' },
                createElement('text', { x: 32, y: 51, fontSize: 52, textAnchor: 'middle' }, article.icon),
            ),
        );
    } else {
        const Icon =
            article.icon_type === 'lucide' && article.icon && Object.hasOwn(icons, article.icon)
                ? icons[article.icon as keyof typeof icons]
                : fallback === 'collection'
                  ? Database
                  : FileText;
        svg = renderToStaticMarkup(createElement(Icon, { color: '#525252', xmlns: 'http://www.w3.org/2000/svg' }));
    }

    return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

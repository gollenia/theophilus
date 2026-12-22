import i18n from 'i18next';
import { Bookmark as BookmarkIcon, Link as LinkIcon } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import ArticleIcon from '@/components/tree/ArticleIcon';
import type { Bookmark } from '../../dashboardTypes';
import { bookmarkFavicon, bookmarkLabel, bookmarkUrl } from './bookmarks';

export const bookmarksWidgetHeader = {
    get defaultTitle() {
        return i18n.t('dashboard:bookmarks');
    },
    icon: BookmarkIcon,
};

function BookmarkImage({ bookmark, url }: { bookmark: Bookmark; url: string }) {
    const [failed, setFailed] = useState(false);
    if (bookmark.icon_type !== 'favicon' && bookmark.icon) {
        return <ArticleIcon article={bookmark} className="size-4" />;
    }
    if (bookmark.icon_type === 'favicon' && !failed) {
        return (
            <img
                src={bookmarkFavicon(url)}
                alt=""
                className="size-4 rounded-sm object-contain"
                referrerPolicy="no-referrer"
                onError={() => setFailed(true)}
            />
        );
    }
    return <LinkIcon aria-hidden="true" className="size-4 text-muted-foreground" />;
}

export function BookmarksWidget({ bookmarks }: { bookmarks: Bookmark[] }) {
    const { t: tDash } = useTranslation('dashboard');

    if (!bookmarks.length) return <p className="text-sm text-muted-foreground">{tDash('configureBookmark')}</p>;
    return (
        <ul className="flex flex-col gap-1">
            {bookmarks.map((bookmark) => {
                const url = bookmarkUrl(bookmark.url);
                if (!url) return null;
                return (
                    <li key={bookmark.id}>
                        <a
                            href={url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex items-center gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring"
                        >
                            <span className="shrink-0">
                                <BookmarkImage
                                    key={`${bookmark.id}-${url}-${bookmark.icon_type}-${bookmark.icon}`}
                                    bookmark={bookmark}
                                    url={url}
                                />
                            </span>
                            <span className="min-w-0 truncate">{bookmarkLabel(url, bookmark.title)}</span>
                        </a>
                    </li>
                );
            })}
        </ul>
    );
}

import { Link } from '@inertiajs/react';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import ArticleIcon from '@/components/tree/ArticleIcon';
import type { WorkspaceSummary } from '@/components/workspace/WorkspaceShell';
import { useFormatters } from '@/i18n';
import { show as articleShow } from '@/routes/articles';
import { show as showIcon } from '@/routes/articles/icon';
import type { Article } from './dashboardTypes';

export function PageList({
    articles,
    workspace,
    type,
    borderless = false,
}: {
    articles: Article[];
    workspace?: WorkspaceSummary;
    type: 'newest' | 'recent';
    borderless?: boolean;
}) {
    const { region } = useFormatters();
    const { t: tDash } = useTranslation('dashboard');

    const container = useRef<HTMLDivElement>(null);
    const [visibleCount, setVisibleCount] = useState(0);

    useEffect(() => {
        const element = container.current;
        if (!element) return;
        const observer = new ResizeObserver(([entry]) => setVisibleCount(Math.floor(entry.contentRect.height / 72)));
        observer.observe(element);
        return () => observer.disconnect();
    }, []);

    return (
        <div ref={container} className="min-h-0 flex-1 overflow-hidden">
            {articles.length === 0 ? (
                <p className={`${borderless ? '' : 'p-4'} text-sm text-muted-foreground`}>{tDash('noPages')}</p>
            ) : (
                <ul>
                    {articles.slice(0, visibleCount).map((article) => {
                        const articleWorkspace = article.workspace ?? workspace;
                        if (!articleWorkspace) return null;
                        return (
                            <li key={article.id} className="h-[72px] border-b border-border last:border-b-0">
                                <Link
                                    className={`flex h-full min-w-0 items-center gap-3 ${borderless ? '' : 'px-4'} hover:bg-accent/50`}
                                    href={articleShow({ workspace: articleWorkspace, article })}
                                >
                                    <span className="flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-md border border-border">
                                        <ArticleIcon
                                            article={article}
                                            uploadUrl={showIcon.url(
                                                { workspace: articleWorkspace, article },
                                                { query: { v: article.updated_at ?? '' } },
                                            )}
                                        />
                                    </span>
                                    <span className="min-w-0">
                                        <span className="block truncate text-base font-medium">
                                            {article.title || tDash('untitled')}
                                        </span>
                                        {!workspace && articleWorkspace.name && (
                                            <span className="block truncate text-xs text-muted-foreground">
                                                {articleWorkspace.name}
                                            </span>
                                        )}
                                        {(type === 'recent' ? article.visited_at : article.created_at) && (
                                            <span className="block text-sm text-muted-foreground">
                                                {new Intl.DateTimeFormat(
                                                    region,
                                                    type === 'recent'
                                                        ? { dateStyle: 'medium', timeStyle: 'short' }
                                                        : { dateStyle: 'medium' },
                                                ).format(
                                                    new Date(
                                                        (type === 'recent'
                                                            ? article.visited_at
                                                            : article.created_at) as string,
                                                    ),
                                                )}
                                            </span>
                                        )}
                                    </span>
                                </Link>
                            </li>
                        );
                    })}
                </ul>
            )}
        </div>
    );
}

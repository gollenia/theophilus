import { Link } from '@inertiajs/react';
import { useTranslation } from 'react-i18next';
import ArticleIcon from '@/components/tree/ArticleIcon';
import { Separator } from '@/components/ui/separator';
import { show as articleIcon } from '@/routes/articles/icon';
import { show as showPublicArticle } from '@/routes/public-articles';

export type RecentWorkspaceArticle = {
    id: number;
    public_id: string;
    title: string;
    icon: string | null;
    icon_type: 'emoji' | 'lucide' | 'upload' | null;
    updated_at: string | null;
    visited_at: string;
    workspace: { id: number; name: string; slug: string };
};

export function RecentWorkspaceArticles({ articles }: { articles: RecentWorkspaceArticle[] }) {
    const { t } = useTranslation('navigation');
    return (
        <section aria-labelledby="recent-articles-title" className="mt-10">
            <Separator className="bg-neutral-300 dark:bg-neutral-700" />
            <h2 id="recent-articles-title" className="mt-8 text-xl font-semibold tracking-tight">
                {t('sidebar.recent')}
            </h2>
            {articles.length === 0 ? (
                <p className="mt-4 text-sm text-muted-foreground">{t('sidebar.noRecent')}</p>
            ) : (
                <ul className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-3">
                    {articles.map((article) => (
                        <li key={article.id} className="min-w-0">
                            <Link
                                href={showPublicArticle(article.public_id)}
                                className="flex min-w-0 items-center gap-3 rounded-lg px-3 py-3 transition-colors hover:bg-accent/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                            >
                                <span className="flex size-10 shrink-0 items-center justify-center rounded-md border border-neutral-300 dark:border-neutral-700">
                                    <ArticleIcon
                                        article={article}
                                        uploadUrl={articleIcon.url(
                                            { workspace: article.workspace.slug, article: article.id },
                                            { query: { v: article.updated_at ?? '' } },
                                        )}
                                    />
                                </span>
                                <span className="min-w-0">
                                    <span className="block truncate text-sm font-medium">
                                        {article.title || t('unnamed')}
                                    </span>
                                    <span className="block truncate text-xs text-muted-foreground">
                                        {article.workspace.name}
                                    </span>
                                </span>
                            </Link>
                        </li>
                    ))}
                </ul>
            )}
        </section>
    );
}

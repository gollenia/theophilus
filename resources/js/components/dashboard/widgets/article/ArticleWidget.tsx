import { Link } from '@inertiajs/react';
import i18n from 'i18next';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { CoverFocalImage } from '@/components/article/CoverFocalImage';
import ArticleIcon from '@/components/tree/ArticleIcon';
import { PagePicker } from '@/components/workspace/PagePicker';
import { pageSearchPaths } from '@/components/workspace/pageSearchPaths';
import type { ArticleTreeItem } from '@/components/workspace/types';
import type { WorkspaceSummary } from '@/components/workspace/WorkspaceShell';
import { show as articleShow } from '@/routes/articles';
import { show as showCover } from '@/routes/articles/cover-image';
import { show as showIcon } from '@/routes/articles/icon';
import type { Article, Widget } from '../../dashboardTypes';

export function ArticleWidget({
    widget,
    articles,
    navigation,
    workspace,
    editing,
    change,
}: {
    widget: Widget;
    articles: Article[];
    navigation: ArticleTreeItem[];
    workspace?: WorkspaceSummary;
    editing: boolean;
    change: (id: string, updates: Partial<Widget>) => void;
}) {
    const { t } = useTranslation(['workspace', 'navigation']);
    const unnamed = t('navigation:unnamed');
    const paths = useMemo(() => pageSearchPaths(navigation, unnamed), [navigation, unnamed]);
    if (editing)
        return (
            <PagePicker
                label={t('picker.document')}
                value={widget.article_id ? String(widget.article_id) : null}
                options={articles.map((article) => ({
                    value: String(article.id),
                    label: article.title.trim() ? article.title : unnamed,
                    detail: workspace ? paths.get(article.id) : article.workspace?.name,
                }))}
                onChange={(value) => change(widget.id, { article_id: Number(value) })}
            />
        );
    const article = articles.find((item) => item.id === widget.article_id);
    if (!article) return <p className="p-4 text-sm text-muted-foreground">{t('picker.missingDocument')}</p>;
    const articleWorkspace = article.workspace ?? workspace;
    if (!articleWorkspace) return <p className="p-4 text-sm text-muted-foreground">{t('picker.missingDocument')}</p>;
    return (
        <Link
            href={articleShow({ workspace: articleWorkspace, article })}
            className="group relative flex h-full min-h-0 flex-1 items-end overflow-hidden bg-slate-800 text-white"
        >
            {article.cover_image_path && (
                <CoverFocalImage
                    alt=""
                    className="absolute inset-0 size-full object-cover transition-transform duration-500 group-hover:scale-105"
                    focusX={article.cover_focus_x}
                    focusY={article.cover_focus_y}
                    src={showCover.url(
                        { workspace: articleWorkspace, article },
                        { query: { size: 'card', v: article.updated_at ?? '' } },
                    )}
                />
            )}
            <span
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/35 to-black/20"
            />
            <span className="relative flex min-w-0 items-center gap-3 p-4">
                <ArticleIcon
                    article={article}
                    className="size-6 shrink-0 object-contain text-white"
                    uploadUrl={showIcon.url({ workspace: articleWorkspace, article })}
                />
                <span className="text-xl font-semibold">{article.title.trim() ? article.title : unnamed}</span>
            </span>
        </Link>
    );
}

export const articleWidgetHeader = {
    get defaultTitle() {
        return i18n.t('dashboard:document');
    },
    visible: false,
};

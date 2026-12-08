import { Link } from '@inertiajs/react';
import { CoverFocalImage } from '@/components/article/CoverFocalImage';
import ArticleIcon from '@/components/tree/ArticleIcon';
import type { WorkspaceSummary } from '@/components/workspace/WorkspaceShell';
import { show as articleShow } from '@/routes/articles';
import { show as showCover } from '@/routes/articles/cover-image';
import { show as showIcon } from '@/routes/articles/icon';
import { WidgetSelect } from './DashboardWidgetSelect';
import type { Article, Widget } from './dashboardTypes';

export function ArticleWidget({
    widget,
    articles,
    workspace,
    editing,
    change,
}: {
    widget: Widget;
    articles: Article[];
    workspace: WorkspaceSummary;
    editing: boolean;
    change: (id: string, updates: Partial<Widget>) => void;
}) {
    if (editing)
        return (
            <WidgetSelect
                label="Dokument auswählen"
                value={String(widget.article_id ?? '')}
                options={articles.map((article) => ({ value: String(article.id), label: article.title }))}
                onChange={(value) => change(widget.id, { article_id: Number(value) })}
            />
        );
    const article = articles.find((item) => item.id === widget.article_id);
    if (!article) return <p className="p-4 text-sm text-muted-foreground">Dokument nicht verfügbar.</p>;
    return (
        <Link
            href={articleShow({ workspace, article })}
            className="group relative flex h-full min-h-0 flex-1 items-end overflow-hidden bg-slate-800 text-white"
        >
            {article.cover_image_path && (
                <CoverFocalImage
                    alt=""
                    className="absolute inset-0 size-full object-cover transition-transform duration-500 group-hover:scale-105"
                    focusX={article.cover_focus_x}
                    focusY={article.cover_focus_y}
                    src={showCover.url(
                        { workspace, article },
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
                    uploadUrl={showIcon.url({ workspace, article })}
                />
                <span className="text-xl font-semibold">{article.title || 'Unbenannt'}</span>
            </span>
        </Link>
    );
}

export const articleWidgetHeader = { defaultTitle: 'Dokument', editableTitle: false, visible: false };

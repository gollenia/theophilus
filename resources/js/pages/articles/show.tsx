import { Head } from '@inertiajs/react';

import { ArticleTitleEditor } from '@/components/article/ArticleTitleEditor';
import { IconSelector } from '@/components/iconSelector/IconSelector';
import { WorkspaceShell, type ArticleTreeItem, type WorkspaceSummary } from '@/components/workspace/WorkspaceShell';

interface Article {
    id: number;
    title: string;
    icon?: string | null;
    icon_type?: string | null;
}

interface ArticleShowProps {
    workspace: WorkspaceSummary;
    workspaces: WorkspaceSummary[];
    articles: ArticleTreeItem[];
    article: Article;
}

export default function ArticleShow({ article, articles, workspace, workspaces }: ArticleShowProps) {
    return (
        <>
            <Head title={article.title} />

            <WorkspaceShell
                activeArticleId={article.id}
                activeArticleTitle={article.title}
                articles={articles}
                workspace={workspace}
                workspaces={workspaces}
            >
                <section className="mx-auto max-w-3xl px-10 py-12">
                    <IconSelector article={article} workspace={workspace} />
                    <ArticleTitleEditor article={article} workspace={workspace} />
                </section>
            </WorkspaceShell>
        </>
    );
}

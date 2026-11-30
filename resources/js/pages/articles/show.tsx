import { Head } from '@inertiajs/react';

import { PropertyInspector } from '@/components/views/table/PropertyInspector';
import type { CollectionEntry, CollectionProperty } from '@/components/views/table/types';
import { ArticleCoverImage } from '@/components/article/ArticleCoverImage';
import { ArticleTitleEditor } from '@/components/article/ArticleTitleEditor';
import { IconSelector } from '@/components/iconSelector/IconSelector';
import { WorkspaceShell, type ArticleTreeItem, type WorkspaceSummary } from '@/components/workspace/WorkspaceShell';

interface Article {
    id: number;
    title: string;
    icon?: string | null;
    icon_type?: string | null;
    collection_id?: number | null;
    cover_image_path?: string | null;
    updated_at?: string | null;
}

interface ArticleShowProps {
    workspace: WorkspaceSummary;
    workspaces: WorkspaceSummary[];
    articles: ArticleTreeItem[];
    article: Article;
    canEditCoverImage: boolean;
    propertyInspector: { collection: { id: number; name: string }; entry: CollectionEntry; properties: CollectionProperty[]; canEdit: boolean } | null;
}

export default function ArticleShow({ article, articles, workspace, workspaces, canEditCoverImage, propertyInspector }: ArticleShowProps) {
    return (
        <>
            <Head title={article.title} />

            <WorkspaceShell
                inspector={<div className="space-y-6"><section><h3 className="text-sm font-semibold">Dokument</h3><p className="mt-2 text-sm text-muted-foreground">{article.title || 'Unbenannt'}</p></section>{propertyInspector && <PropertyInspector key={article.id} workspace={workspace} data={propertyInspector} />}</div>}
                activeCollectionId={article.collection_id ?? undefined}
                activeArticleId={article.id}
                activeArticleTitle={article.title}
                articles={articles}
                workspace={workspace}
                workspaces={workspaces}
            >
                <section className="mx-auto max-w-3xl px-10 py-12">
                    {article.collection_id && <ArticleCoverImage article={article} workspace={workspace} canEdit={canEditCoverImage} />}
                    <IconSelector article={article} workspace={workspace} />
                    <ArticleTitleEditor article={article} workspace={workspace} />
                </section>
            </WorkspaceShell>
        </>
    );
}

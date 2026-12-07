import { Link, usePage } from '@inertiajs/react';
import ArticleIcon from '@/components/tree/ArticleIcon';
import { show as showArticle } from '@/routes/articles';
import { show as showArticleIcon } from '@/routes/articles/icon';
import { show as showWorkspace } from '@/routes/workspaces';
import { SidebarSection } from './SidebarSection';
import type { WorkspaceSummary } from './types';
import { WorkspaceIcon } from './WorkspaceIcon';

type SharedArticle = {
    id: number;
    title: string;
    icon?: string | null;
    icon_type?: string | null;
    workspace: { slug: string; name: string };
    inviter?: string | null;
};

export function SharedArticleList({ activeArticleId }: { activeArticleId?: number }) {
    const { sharedArticles = [], sharedWorkspaces = [] } = usePage<{
        sharedArticles?: SharedArticle[];
        sharedWorkspaces?: WorkspaceSummary[];
    }>().props;
    return (
        <SidebarSection title="Geteilt" sectionKey="shared">
            {sharedArticles.length === 0 && sharedWorkspaces.length === 0 ? (
                <p className="px-2.5 py-1 text-xs text-muted-foreground">Noch keine Freigaben</p>
            ) : (
                <nav aria-label="Geteilte Inhalte" className="mt-2 grid gap-0.5">
                    {sharedWorkspaces.map((workspace) => (
                        <Link
                            key={`workspace-${workspace.id}`}
                            href={showWorkspace(workspace)}
                            className="flex min-w-0 items-center gap-1.5 rounded-md px-2.5 py-1 text-sm hover:bg-accent/50"
                        >
                            <WorkspaceIcon
                                workspace={workspace}
                                className="size-4 shrink-0 object-contain text-center"
                            />
                            <span className="truncate">{workspace.name}</span>
                        </Link>
                    ))}
                    {sharedArticles.map((article) => (
                        <Link
                            key={article.id}
                            href={showArticle({ workspace: article.workspace.slug, article: article.id })}
                            aria-current={activeArticleId === article.id ? 'page' : undefined}
                            title={`${article.workspace.name}${article.inviter ? ` · Geteilt von ${article.inviter}` : ''}`}
                            className={`flex min-w-0 items-center gap-1.5 rounded-md px-2.5 py-1 text-sm hover:bg-accent/50 ${activeArticleId === article.id ? 'bg-accent font-medium' : ''}`}
                        >
                            <ArticleIcon
                                article={article}
                                uploadUrl={showArticleIcon.url({
                                    workspace: article.workspace.slug,
                                    article: article.id,
                                })}
                            />
                            <span className="truncate">{article.title || 'Unbenannt'}</span>
                        </Link>
                    ))}
                </nav>
            )}
        </SidebarSection>
    );
}

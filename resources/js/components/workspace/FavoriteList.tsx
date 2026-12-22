import { Link, usePage } from '@inertiajs/react';
import { ExternalLink, Pencil } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import ArticleIcon from '@/components/tree/ArticleIcon';
import { FavoriteMenuItem } from '@/components/tree/FavoriteMenuItem';
import { TreeNodeDialogs } from '@/components/tree/TreeNodeDialogs';
import { ContextMenu, ContextMenuContent, ContextMenuItem, ContextMenuTrigger } from '@/components/ui/context-menu';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { articleNavigationProps } from '@/components/workspace/navigationPath';
import { SidebarSection } from '@/components/workspace/SidebarSection';
import type { FavoriteArticle, WorkspaceSummary } from '@/components/workspace/types';
import { show as showArticle } from '@/routes/articles';
import { show as showArticleIcon } from '@/routes/articles/icon';

export function FavoriteList({
    workspace,
    activeArticleId,
}: {
    workspace: WorkspaceSummary;
    activeArticleId?: number;
}) {
    const { t } = useTranslation('navigation');
    const { component, props } = usePage<{ favorites?: FavoriteArticle[]; workspace?: WorkspaceSummary }>();
    const [renaming, setRenaming] = useState<FavoriteArticle | null>(null);
    const [favoriteError, setFavoriteError] = useState(false);
    const favorites = props.favorites ?? [];
    if (favorites.length === 0) return null;

    return (
        <SidebarSection title={t('sidebar.pinned')} sectionKey="favorites">
            <nav aria-label={t('sidebar.pinned')} className="mt-2 grid gap-0.5">
                {favorites.map((article) => (
                    <ContextMenu key={article.id}>
                        <ContextMenuTrigger>
                            <Link
                                href={showArticle({ workspace, article })}
                                only={articleNavigationProps(component, props.workspace?.id, workspace.id)}
                                aria-current={activeArticleId === article.id ? 'page' : undefined}
                                className={`flex min-w-0 items-center gap-1.5 rounded-md px-2.5 py-1 text-sm hover:bg-accent/50 ${activeArticleId === article.id ? 'bg-accent font-medium' : ''}`}
                            >
                                <ArticleIcon
                                    article={article}
                                    uploadUrl={showArticleIcon.url({ workspace, article })}
                                />
                                <span className="truncate">{article.title || t('unnamed')}</span>
                            </Link>
                        </ContextMenuTrigger>
                        <ContextMenuContent>
                            <FavoriteMenuItem
                                workspace={workspace}
                                article={article}
                                onError={() => setFavoriteError(true)}
                            />
                            <ContextMenuItem
                                render={
                                    <a
                                        href={showArticle.url({ workspace, article })}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                    />
                                }
                            >
                                <ExternalLink aria-hidden="true" className="size-4" />
                                {t('actions.newTab')}
                            </ContextMenuItem>
                            {(workspace.role === 'owner' || workspace.role === 'editor') && (
                                <ContextMenuItem onClick={() => window.setTimeout(() => setRenaming(article), 0)}>
                                    <Pencil aria-hidden="true" className="size-4" />
                                    {t('actions.rename')}
                                </ContextMenuItem>
                            )}
                        </ContextMenuContent>
                    </ContextMenu>
                ))}
            </nav>
            {renaming && (
                <TreeNodeDialogs
                    node={{ ...renaming, resource_id: renaming.id, type: 'article', children: [] }}
                    workspace={workspace}
                    renaming
                    deleting={false}
                    onRenameOpenChange={(open) => {
                        if (!open) setRenaming(null);
                    }}
                    onDeleteOpenChange={() => {}}
                />
            )}
            <Dialog open={favoriteError} onOpenChange={setFavoriteError}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>{t('sidebar.pinFailed')}</DialogTitle>
                        <DialogDescription>{t('actions.tryAgain')}</DialogDescription>
                    </DialogHeader>
                </DialogContent>
            </Dialog>
        </SidebarSection>
    );
}

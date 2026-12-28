import { Link, router, usePage } from '@inertiajs/react';
import { Copy, ExternalLink, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import ArticleIcon from '@/components/tree/ArticleIcon';
import { useConfirmation } from '@/components/ui/confirm-dialog';
import {
    ContextMenu,
    ContextMenuContent,
    ContextMenuItem,
    ContextMenuSub,
    ContextMenuSubContent,
    ContextMenuSubTrigger,
    ContextMenuTrigger,
} from '@/components/ui/context-menu';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { show as showArticle } from '@/routes/articles';
import { show as showArticleIcon } from '@/routes/articles/icon';
import { adopt, leave } from '@/routes/shared-articles';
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
    const { t } = useTranslation('navigation');
    const ask = useConfirmation();
    const {
        sharedArticles = [],
        sharedWorkspaces = [],
        ownedWorkspaces = [],
    } = usePage<{
        sharedArticles?: SharedArticle[];
        sharedWorkspaces?: WorkspaceSummary[];
        ownedWorkspaces?: WorkspaceSummary[];
    }>().props;
    const [error, setError] = useState('');
    if (sharedArticles.length === 0 && sharedWorkspaces.length === 0) return null;
    return (
        <SidebarSection title={t('sidebar.shared')} sectionKey="shared">
            <nav aria-label={t('sidebar.sharedContent')} className="mt-2 grid gap-0.5">
                {sharedWorkspaces.map((workspace) => (
                    <Link
                        key={`workspace-${workspace.id}`}
                        href={showWorkspace(workspace)}
                        className="flex min-w-0 items-center gap-1.5 rounded-md px-2.5 py-1 text-sm hover:bg-accent/50"
                    >
                        <WorkspaceIcon workspace={workspace} className="size-4 shrink-0 object-contain text-center" />
                        <span className="truncate">{workspace.name}</span>
                    </Link>
                ))}
                {sharedArticles.map((article) => (
                    <ContextMenu key={article.id}>
                        <ContextMenuTrigger>
                            <Link
                                href={showArticle({ workspace: article.workspace.slug, article: article.id })}
                                aria-current={activeArticleId === article.id ? 'page' : undefined}
                                title={`${article.workspace.name}${article.inviter ? ` · ${t('sidebar.sharedBy', { name: article.inviter })}` : ''}`}
                                className={`flex min-w-0 items-center gap-1.5 rounded-md px-2.5 py-1 text-sm hover:bg-accent/50 ${activeArticleId === article.id ? 'bg-accent font-medium' : ''}`}
                            >
                                <ArticleIcon
                                    article={article}
                                    uploadUrl={showArticleIcon.url({
                                        workspace: article.workspace.slug,
                                        article: article.id,
                                    })}
                                />
                                <span className="truncate">{article.title || t('unnamed')}</span>
                            </Link>
                        </ContextMenuTrigger>
                        <ContextMenuContent>
                            <ContextMenuItem
                                render={
                                    <a
                                        href={showArticle.url({
                                            workspace: article.workspace.slug,
                                            article: article.id,
                                        })}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                    />
                                }
                            >
                                <ExternalLink /> {t('actions.newTab')}
                            </ContextMenuItem>
                            <ContextMenuSub>
                                <ContextMenuSubTrigger>
                                    <Copy /> {t('sidebar.copyTo')}
                                </ContextMenuSubTrigger>
                                <ContextMenuSubContent>
                                    {ownedWorkspaces.length === 0 ? (
                                        <ContextMenuItem disabled>{t('sidebar.noWorkspace')}</ContextMenuItem>
                                    ) : (
                                        ownedWorkspaces.map((workspace) => (
                                            <ContextMenuItem
                                                key={workspace.id}
                                                onClick={() =>
                                                    router.post(
                                                        adopt.url({ article: article.id }),
                                                        { target_workspace_id: workspace.id },
                                                        {
                                                            onError: (errors) =>
                                                                setError(errors.adopt || t('sidebar.copyFailed')),
                                                        },
                                                    )
                                                }
                                            >
                                                {workspace.name}
                                            </ContextMenuItem>
                                        ))
                                    )}
                                </ContextMenuSubContent>
                            </ContextMenuSub>
                            <ContextMenuItem
                                variant="destructive"
                                onClick={async () => {
                                    if (await ask(t('sidebar.removeShare'), t('actions.remove')))
                                        router.delete(leave.url({ article: article.id }), {
                                            onError: () => setError(t('sidebar.removeFailed')),
                                        });
                                }}
                            >
                                <Trash2 /> {t('actions.remove')}
                            </ContextMenuItem>
                        </ContextMenuContent>
                    </ContextMenu>
                ))}
            </nav>
            <Dialog
                open={!!error}
                onOpenChange={(open) => {
                    if (!open) setError('');
                }}
            >
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>{t('actions.failed')}</DialogTitle>
                        <DialogDescription>{error}</DialogDescription>
                    </DialogHeader>
                </DialogContent>
            </Dialog>
        </SidebarSection>
    );
}

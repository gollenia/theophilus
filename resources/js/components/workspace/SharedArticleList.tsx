import { Link, router, usePage } from '@inertiajs/react';
import { Copy, ExternalLink, Trash2 } from 'lucide-react';
import { useState } from 'react';
import ArticleIcon from '@/components/tree/ArticleIcon';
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
        <SidebarSection title="Geteilt" sectionKey="shared">
            <nav aria-label="Geteilte Inhalte" className="mt-2 grid gap-0.5">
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
                                <ExternalLink /> In neuem Tab öffnen
                            </ContextMenuItem>
                            <ContextMenuSub>
                                <ContextMenuSubTrigger>
                                    <Copy /> In Workspace übernehmen
                                </ContextMenuSubTrigger>
                                <ContextMenuSubContent>
                                    {ownedWorkspaces.length === 0 ? (
                                        <ContextMenuItem disabled>Kein eigener Workspace vorhanden</ContextMenuItem>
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
                                                                setError(
                                                                    errors.adopt ||
                                                                        'Das Dokument konnte nicht übernommen werden.',
                                                                ),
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
                                onClick={() => {
                                    if (window.confirm('Diese Freigabe entfernen?'))
                                        router.delete(leave.url({ article: article.id }), {
                                            onError: () => setError('Die Freigabe konnte nicht entfernt werden.'),
                                        });
                                }}
                            >
                                <Trash2 /> Entfernen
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
                        <DialogTitle>Aktion fehlgeschlagen</DialogTitle>
                        <DialogDescription>{error}</DialogDescription>
                    </DialogHeader>
                </DialogContent>
            </Dialog>
        </SidebarSection>
    );
}

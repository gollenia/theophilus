import { Link } from '@inertiajs/react';
import { MoreHorizontal, PencilLine, Settings2, Share2 } from 'lucide-react';
import { type ReactNode, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
    ContextMenu,
    ContextMenuContent,
    ContextMenuItem,
    ContextMenuSeparator,
    ContextMenuTrigger,
} from '@/components/ui/context-menu';
import { ShareWorkspaceDialog } from '@/components/workspace/ShareWorkspaceDialog';
import { SidebarSection } from '@/components/workspace/SidebarSection';
import type { WorkspaceSummary } from '@/components/workspace/types';
import { WorkspaceIconBadge } from '@/components/workspace/WorkspaceIcon';
import { show as workspaceShow, index as workspacesIndex } from '@/routes/workspaces';

interface WorkspaceListProps {
    createMenu?: ReactNode;
    activeWorkspace?: WorkspaceSummary;
    onDelete: (workspace: WorkspaceSummary) => void;
    onEdit: (workspace: WorkspaceSummary) => void;
    onEditIcon: (workspace: WorkspaceSummary) => void;
    workspaces: WorkspaceSummary[];
}

export function WorkspaceList({
    createMenu,
    activeWorkspace,
    onDelete,
    onEdit,
    onEditIcon,
    workspaces,
}: WorkspaceListProps) {
    const { t } = useTranslation('navigation');
    const displayedWorkspaces = workspaces.slice(0, 4);
    const [sharing, setSharing] = useState<WorkspaceSummary | null>(null);

    return (
        <>
            <SidebarSection
                title={t('actions.workspaces')}
                sectionKey="workspaces"
                action={
                    <div className="flex items-center">
                        <Link
                            aria-label={t('actions.showAll')}
                            className="px-2.5 text-xs text-muted-foreground hover:text-foreground max-md:flex max-md:items-center"
                            href={workspacesIndex()}
                        >
                            {t('actions.all')}
                        </Link>
                        {createMenu}
                    </div>
                }
            >
                <nav className="mt-1 grid gap-0.5">
                    {displayedWorkspaces.map((item) => {
                        const workspaceLink = (
                            <Link
                                className={`flex min-w-0 items-center gap-1.5 rounded-md py-1.5 px-2.5 text-sm hover:bg-stone-200/70 dark:hover:bg-accent ${activeWorkspace?.id === item.id ? 'bg-stone-200/70 font-medium text-foreground dark:bg-accent' : 'text-stone-700 dark:text-foreground'}`}
                                href={workspaceShow(item)}
                            >
                                <WorkspaceIconBadge workspace={item} />
                                <span className="min-w-0 flex-1 truncate">{item.name}</span>
                            </Link>
                        );

                        if (item.role !== 'owner') {
                            return <div key={item.id}>{workspaceLink}</div>;
                        }

                        return (
                            <ContextMenu key={item.id}>
                                <ContextMenuTrigger>{workspaceLink}</ContextMenuTrigger>
                                <ContextMenuContent className="w-52">
                                    <ContextMenuItem onClick={() => window.setTimeout(() => setSharing(item), 0)}>
                                        <Share2 /> {t('actions.share')}
                                    </ContextMenuItem>
                                    <ContextMenuItem onClick={() => window.setTimeout(() => onEdit(item), 0)}>
                                        <Settings2 />
                                        {t('actions.edit')}
                                    </ContextMenuItem>
                                    <ContextMenuItem onClick={() => window.setTimeout(() => onEditIcon(item), 0)}>
                                        <PencilLine />
                                        {t('actions.icon')}
                                    </ContextMenuItem>
                                    <ContextMenuSeparator />
                                    <ContextMenuItem
                                        onClick={() => window.setTimeout(() => onDelete(item), 0)}
                                        variant="destructive"
                                    >
                                        {t('actions.delete')}
                                    </ContextMenuItem>
                                </ContextMenuContent>
                            </ContextMenu>
                        );
                    })}
                </nav>
                {workspaces.length > displayedWorkspaces.length && (
                    <Link
                        className="mt-1 flex items-center gap-1.5 rounded-md py-1.5 px-2.5 text-sm text-muted-foreground hover:bg-stone-200/70 hover:text-foreground dark:hover:bg-accent"
                        href={workspacesIndex()}
                    >
                        <MoreHorizontal aria-hidden="true" className="size-4" />
                        {t('actions.showAll')}
                    </Link>
                )}
            </SidebarSection>
            {sharing && (
                <ShareWorkspaceDialog
                    workspace={sharing}
                    open
                    onOpenChange={(open) => {
                        if (!open) setSharing(null);
                    }}
                />
            )}
        </>
    );
}

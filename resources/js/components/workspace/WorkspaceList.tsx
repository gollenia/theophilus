import { Link } from '@inertiajs/react';
import { cn } from 'cn';
import { MoreHorizontal, PencilLine, Settings2, Share2 } from 'lucide-react';
import { type CSSProperties, type ReactNode, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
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
import { WorkspaceIcon } from '@/components/workspace/WorkspaceIcon';
import { workspaceColor } from '@/lib/color-palette';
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
                <nav className="mt-1 grid grid-cols-2 gap-1.5 mobile-nav:gap-2 [&>*]:min-w-0">
                    {displayedWorkspaces.map((item) => {
                        const active = activeWorkspace?.id === item.id;
                        const workspaceLink = (
                            <Button
                                variant="outline"
                                nativeButton={false}
                                render={<Link href={workspaceShow(item)} />}
                                aria-current={active ? 'page' : undefined}
                                title={item.name}
                                style={{ '--workspace-color': workspaceColor(item.color) } as CSSProperties}
                                className={cn(
                                    'w-full min-w-0 justify-start gap-2.5 text-left shadow-none mobile-nav:h-12',
                                    active
                                        ? 'border-(--workspace-color)/55 bg-(--workspace-color)/15 font-semibold hover:bg-(--workspace-color)/20 dark:border-(--workspace-color)/60 dark:bg-(--workspace-color)/20 dark:hover:bg-(--workspace-color)/25'
                                        : 'border-(--workspace-color)/25 bg-(--workspace-color)/5 font-normal hover:bg-(--workspace-color)/10 dark:border-(--workspace-color)/30 dark:bg-(--workspace-color)/10 dark:hover:bg-(--workspace-color)/15',
                                )}
                            >
                                <WorkspaceIcon
                                    workspace={item}
                                    className="size-4 shrink-0 object-contain text-center leading-4 text-[color-mix(in_oklab,var(--workspace-color)_60%,var(--foreground))] mobile-nav:size-5 mobile-nav:leading-5"
                                />
                                <span className="min-w-0 truncate">{item.name}</span>
                            </Button>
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

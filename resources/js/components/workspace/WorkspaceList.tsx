import { Link } from '@inertiajs/react';
import { MoreHorizontal, PencilLine, Settings2 } from 'lucide-react';
import {
    ContextMenu,
    ContextMenuContent,
    ContextMenuItem,
    ContextMenuSeparator,
    ContextMenuTrigger,
} from '@/components/ui/context-menu';
import type { WorkspaceSummary } from '@/components/workspace/types';
import { WorkspaceIcon } from '@/components/workspace/WorkspaceIcon';
import { show as workspaceShow, index as workspacesIndex } from '@/routes/workspaces';

interface WorkspaceListProps {
    activeWorkspace?: WorkspaceSummary;
    onDelete: (workspace: WorkspaceSummary) => void;
    onEdit: (workspace: WorkspaceSummary) => void;
    onEditIcon: (workspace: WorkspaceSummary) => void;
    workspaces: WorkspaceSummary[];
}

export function WorkspaceList({ activeWorkspace, onDelete, onEdit, onEditIcon, workspaces }: WorkspaceListProps) {
    const displayedWorkspaces = workspaces.slice(0, 4);

    return (
        <section aria-label="Workspaces" className="mt-5">
            <div className="mb-1 flex items-center justify-between px-2.5">
                <p className="text-xs font-medium text-muted-foreground">Workspaces</p>
                <Link
                    aria-label="Alle Workspaces anzeigen"
                    className="text-xs text-muted-foreground hover:text-foreground"
                    href={workspacesIndex()}
                >
                    Alle
                </Link>
            </div>
            <nav className="grid gap-0.5">
                {displayedWorkspaces.map((item) => {
                    const workspaceLink = (
                        <Link
                            className={`flex min-w-0 items-center gap-1.5 rounded-md py-1.5 pr-2.5 pl-[calc(24px+var(--spacing)*1.5)] text-sm hover:bg-stone-200/70 dark:hover:bg-accent ${activeWorkspace?.id === item.id ? 'bg-stone-200/70 font-medium text-foreground dark:bg-accent' : 'text-stone-700 dark:text-foreground'}`}
                            href={workspaceShow(item)}
                        >
                            <WorkspaceIcon workspace={item} />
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
                                <ContextMenuItem onClick={() => window.setTimeout(() => onEdit(item), 0)}>
                                    <Settings2 />
                                    Workspace bearbeiten
                                </ContextMenuItem>
                                <ContextMenuItem onClick={() => window.setTimeout(() => onEditIcon(item), 0)}>
                                    <PencilLine />
                                    Icon ändern
                                </ContextMenuItem>
                                <ContextMenuSeparator />
                                <ContextMenuItem
                                    onClick={() => window.setTimeout(() => onDelete(item), 0)}
                                    variant="destructive"
                                >
                                    Workspace löschen
                                </ContextMenuItem>
                            </ContextMenuContent>
                        </ContextMenu>
                    );
                })}
            </nav>
            {workspaces.length > displayedWorkspaces.length && (
                <Link
                    className="mt-1 flex items-center gap-1.5 rounded-md py-1.5 pr-2.5 pl-[calc(24px+var(--spacing)*1.5)] text-sm text-muted-foreground hover:bg-stone-200/70 hover:text-foreground dark:hover:bg-accent"
                    href={workspacesIndex()}
                >
                    <MoreHorizontal aria-hidden="true" className="size-4" />
                    Alle Workspaces anzeigen
                </Link>
            )}
        </section>
    );
}

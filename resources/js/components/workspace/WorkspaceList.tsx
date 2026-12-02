import { Link } from '@inertiajs/react';
import { MoreHorizontal, PencilLine, Settings2 } from 'lucide-react';

import { WorkspaceIcon } from '@/components/workspace/WorkspaceIcon';
import type { WorkspaceSummary } from '@/components/workspace/types';
import { Button } from '@/components/ui/button';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { index as workspacesIndex, show as workspaceShow } from '@/routes/workspaces';

interface WorkspaceListProps {
    activeWorkspace?: WorkspaceSummary;
    onDelete: () => void;
    onEdit: () => void;
    onEditIcon: () => void;
    workspaces: WorkspaceSummary[];
}

export function WorkspaceList({ activeWorkspace, onDelete, onEdit, onEditIcon, workspaces }: WorkspaceListProps) {
    const displayedWorkspaces = workspaces.slice(0, 4);

    return (
        <section aria-label="Workspaces" className="mt-5">
            <div className="mb-1 flex items-center justify-between px-2.5">
                <p className="text-xs font-medium text-stone-500">Workspaces</p>
                <Link
                    aria-label="Alle Workspaces anzeigen"
                    className="text-xs text-muted-foreground hover:text-foreground"
                    href={workspacesIndex()}
                >
                    Alle
                </Link>
            </div>
            <nav className="grid gap-0.5">
                {displayedWorkspaces.map((item) => (
                    <div
                        className={`group flex items-center gap-1 rounded-md hover:bg-stone-200/70 ${activeWorkspace?.id === item.id ? 'bg-stone-200/70 text-foreground' : 'text-stone-700'}`}
                        key={item.id}
                    >
                        <Link
                            className={`flex min-w-0 flex-1 items-center gap-2 px-2.5 py-1.5 text-sm ${activeWorkspace?.id === item.id ? 'font-medium' : ''}`}
                            href={workspaceShow(item)}
                        >
                            <WorkspaceIcon workspace={item} />
                            <span className="min-w-0 flex-1 truncate">{item.name}</span>
                        </Link>
                        {activeWorkspace?.id === item.id && item.role === 'owner' && (
                            <DropdownMenu>
                                <DropdownMenuTrigger
                                    render={
                                        <Button
                                            aria-label={`${item.name} verwalten`}
                                            className="opacity-0 group-hover:opacity-100 focus-visible:opacity-100"
                                            size="icon-xs"
                                            variant="ghost"
                                        >
                                            <MoreHorizontal aria-hidden="true" />
                                        </Button>
                                    }
                                />
                                <DropdownMenuContent align="end" className="w-52">
                                    <DropdownMenuItem onClick={() => window.setTimeout(onEdit, 0)}>
                                        <Settings2 />
                                        Workspace umbenennen
                                    </DropdownMenuItem>
                                    <DropdownMenuItem onClick={() => window.setTimeout(onEditIcon, 0)}>
                                        <PencilLine />
                                        Icon ändern
                                    </DropdownMenuItem>
                                    <DropdownMenuSeparator />
                                    <DropdownMenuItem
                                        onClick={() => window.setTimeout(onDelete, 0)}
                                        variant="destructive"
                                    >
                                        Workspace löschen
                                    </DropdownMenuItem>
                                </DropdownMenuContent>
                            </DropdownMenu>
                        )}
                    </div>
                ))}
            </nav>
            {workspaces.length > displayedWorkspaces.length && (
                <Link
                    className="mt-1 flex items-center gap-2 rounded-md px-2.5 py-1.5 text-sm text-muted-foreground hover:bg-stone-200/70 hover:text-foreground"
                    href={workspacesIndex()}
                >
                    <MoreHorizontal aria-hidden="true" className="size-4" />
                    Alle Workspaces anzeigen
                </Link>
            )}
        </section>
    );
}

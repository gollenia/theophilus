import { Link } from '@inertiajs/react';
import { Settings2 } from 'lucide-react';
import { useState } from 'react';
import { IconStack } from '@/components/reui/icon-stack';
import { Button } from '@/components/ui/button';
import type { WorkspaceSummary } from '@/components/workspace/types';
import { RenameWorkspaceDialog } from '@/components/workspace/WorkspaceDialogs';
import { WorkspaceIcon } from '@/components/workspace/WorkspaceIcon';
import { colorStyle } from '@/lib/color-palette';
import { show as workspaceShow } from '@/routes/workspaces';

export function WorkspaceCards({ workspaces }: { workspaces: WorkspaceSummary[] }) {
    const [editing, setEditing] = useState<WorkspaceSummary | null>(null);

    return (
        <>
            <div className="space-y-4">
                {workspaces.length ? (
                    <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,14rem),1fr))] gap-3">
                        {workspaces.map((workspace) => (
                            <article
                                key={workspace.id}
                                className="group relative rounded-xl border border-neutral-300 bg-card text-card-foreground shadow-sm transition-colors hover:border-foreground/30 hover:bg-accent/30"
                            >
                                <Link
                                    href={workspaceShow(workspace)}
                                    className="flex min-h-36 flex-col gap-3 rounded-xl p-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                                >
                                    <IconStack aria-hidden="true" className="h-[54px] w-12">
                                        <span
                                            className={`flex size-5 items-center justify-center rounded-sm ${colorStyle(workspace.color).icon}`}
                                        >
                                            <WorkspaceIcon
                                                workspace={workspace}
                                                className="size-4 shrink-0 object-contain text-center text-base leading-4"
                                            />
                                        </span>
                                    </IconStack>
                                    <div className="min-w-0 space-y-1">
                                        <h2 className="truncate text-base font-semibold">{workspace.name}</h2>
                                        <p className="line-clamp-2 whitespace-pre-line text-sm text-muted-foreground">
                                            {workspace.description || 'Keine Beschreibung vorhanden.'}
                                        </p>
                                    </div>
                                </Link>
                                {workspace.role === 'owner' && (
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        size="icon-sm"
                                        className="absolute top-3 right-3"
                                        aria-label={`${workspace.name} bearbeiten`}
                                        onClick={() => setEditing(workspace)}
                                    >
                                        <Settings2 />
                                    </Button>
                                )}
                            </article>
                        ))}
                    </div>
                ) : (
                    <p className="text-sm text-muted-foreground">
                        Noch kein Workspace vorhanden. Erstelle einen Workspace für deine Dokumente.
                    </p>
                )}
            </div>
            {editing && (
                <RenameWorkspaceDialog
                    workspace={editing}
                    open
                    onOpenChange={(open) => {
                        if (!open) setEditing(null);
                    }}
                />
            )}
        </>
    );
}

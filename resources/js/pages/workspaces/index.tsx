import { Head, Link } from '@inertiajs/react';

import { WorkspaceShell, type WorkspaceSummary } from '@/components/workspace/WorkspaceShell';
import { Button } from '@/components/ui/button';
import { show as workspaceShow } from '@/routes/workspaces';

interface WorkspacesIndexProps {
    workspaces: WorkspaceSummary[];
}

export default function WorkspacesIndex({ workspaces }: WorkspacesIndexProps) {
    return (
        <>
            <Head title="Workspaces" />

            <WorkspaceShell workspaces={workspaces}>
                <section className="mx-auto flex min-h-[calc(100svh-3.5rem)] max-w-2xl items-center px-8 py-12">
                    <div className="space-y-2">
                        <h1 className="text-xl font-semibold">Workspaces</h1>
                        {workspaces.length > 0 ? (
                            <div className="flex flex-wrap gap-2 pt-2">
                                {workspaces.map((workspace) => (
                                    <Button
                                        key={workspace.id}
                                        variant="outline"
                                        nativeButton={false}
                                        render={<Link href={workspaceShow(workspace)} />}
                                    >
                                        {workspace.name}
                                    </Button>
                                ))}
                            </div>
                        ) : (
                            <p className="text-sm text-muted-foreground">Noch kein Workspace vorhanden.</p>
                        )}
                    </div>
                </section>
            </WorkspaceShell>
        </>
    );
}

import { Head } from '@inertiajs/react';

import { WorkspaceShell, type ArticleTreeItem, type WorkspaceSummary } from '@/components/workspace/WorkspaceShell';

interface WorkspaceShowProps {
    workspace: WorkspaceSummary;
    workspaces: WorkspaceSummary[];
    articles: ArticleTreeItem[];
}

export default function WorkspaceShow({ workspace, workspaces, articles }: WorkspaceShowProps) {
    return (
        <>
            <Head title={workspace.name} />

            <WorkspaceShell articles={articles} workspace={workspace} workspaces={workspaces}>
                <section className="flex min-h-[calc(100svh-3.5rem)] items-center justify-center px-8 py-12">
                    <p className="text-sm text-muted-foreground">Wähle ein Dokument aus der Seitenleiste.</p>
                </section>
            </WorkspaceShell>
        </>
    );
}

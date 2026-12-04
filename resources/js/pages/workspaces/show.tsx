import { Head } from '@inertiajs/react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { CreateRootArticleDialog } from '@/components/workspace/WorkspaceDialogs';
import { type ArticleTreeItem, WorkspaceShell, type WorkspaceSummary } from '@/components/workspace/WorkspaceShell';

interface WorkspaceShowProps {
    workspace: WorkspaceSummary;
    workspaces: WorkspaceSummary[];
    articles: ArticleTreeItem[];
}

export default function WorkspaceShow({ workspace, workspaces, articles }: WorkspaceShowProps) {
    const [isCreateArticleOpen, setIsCreateArticleOpen] = useState(false);

    return (
        <>
            <Head title={workspace.name} />

            <WorkspaceShell articles={articles} workspace={workspace} workspaces={workspaces}>
                <section className="flex min-h-[calc(100svh-3.5rem)] flex-col items-center justify-center gap-4 px-8 py-12">
                    <p className="text-sm text-muted-foreground">Wähle ein Dokument aus der Seitenleiste.</p>
                    {workspace.role !== 'viewer' && (
                        <Button onClick={() => setIsCreateArticleOpen(true)}>Dokument anlegen</Button>
                    )}
                </section>
                <CreateRootArticleDialog
                    onOpenChange={setIsCreateArticleOpen}
                    open={isCreateArticleOpen}
                    workspace={workspace}
                />
            </WorkspaceShell>
        </>
    );
}

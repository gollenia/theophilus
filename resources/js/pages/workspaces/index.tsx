import { Head, Link } from '@inertiajs/react';
import { Plus, Settings2 } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { type RecentWorkspaceArticle, RecentWorkspaceArticles } from '@/components/workspace/RecentWorkspaceArticles';
import { CreateWorkspaceDialog, RenameWorkspaceDialog } from '@/components/workspace/WorkspaceDialogs';
import { WorkspaceIcon } from '@/components/workspace/WorkspaceIcon';
import { WorkspaceShell, type WorkspaceSummary } from '@/components/workspace/WorkspaceShell';
import { colorStyle } from '@/lib/color-palette';
import { show as workspaceShow } from '@/routes/workspaces';

interface WorkspacesIndexProps {
    workspaces: WorkspaceSummary[];
    recentArticles: RecentWorkspaceArticle[];
}

export default function WorkspacesIndex({ workspaces, recentArticles }: WorkspacesIndexProps) {
    const [creating, setCreating] = useState(false);
    const [editing, setEditing] = useState<WorkspaceSummary | null>(null);

    return (
        <>
            <Head title="Workspaces" />
            <WorkspaceShell workspaces={workspaces}>
                <section className="mx-auto w-full max-w-6xl px-6 py-12 sm:px-10 sm:py-16">
                    <div className="flex flex-wrap items-end justify-between gap-5 border-b pb-8">
                        <div className="space-y-2">
                            <p className="text-xs font-medium tracking-widest text-muted-foreground uppercase">
                                Dein Überblick
                            </p>
                            <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">Workspaces</h1>
                            <p className="text-sm text-muted-foreground">
                                Wähle einen Workspace, um deine Dokumente zu öffnen.
                            </p>
                        </div>
                        <Button type="button" onClick={() => setCreating(true)}>
                            <Plus /> Neuer Workspace
                        </Button>
                    </div>

                    {workspaces.length > 0 ? (
                        <div className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                            {workspaces.map((workspace) => (
                                <article
                                    key={workspace.id}
                                    className="group relative rounded-xl border border-neutral-300 bg-card text-card-foreground shadow-sm transition-colors hover:border-foreground/30 hover:bg-accent/30"
                                >
                                    <Link
                                        href={workspaceShow(workspace)}
                                        className="flex min-h-44 flex-col gap-5 rounded-xl p-5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                                    >
                                        <div className="flex items-start gap-3 pr-9">
                                            <div
                                                className={`flex size-12 items-center justify-center rounded-lg ${colorStyle(workspace.color).icon}`}
                                            >
                                                <WorkspaceIcon
                                                    workspace={workspace}
                                                    className="size-6 shrink-0 object-contain text-center text-2xl leading-6"
                                                />
                                            </div>
                                        </div>
                                        <div className="min-w-0 space-y-1.5">
                                            <h2 className="truncate text-base font-semibold">{workspace.name}</h2>
                                            <p className="line-clamp-3 whitespace-pre-line text-sm leading-relaxed text-muted-foreground">
                                                {workspace.description || 'Keine Beschreibung vorhanden.'}
                                            </p>
                                        </div>
                                    </Link>
                                    {workspace.role === 'owner' && (
                                        <div className="absolute top-4 right-4 flex gap-1">
                                            <Button
                                                type="button"
                                                variant="ghost"
                                                size="icon-sm"
                                                aria-label={`${workspace.name} bearbeiten`}
                                                onClick={() => setEditing(workspace)}
                                            >
                                                <Settings2 />
                                            </Button>
                                        </div>
                                    )}
                                </article>
                            ))}
                        </div>
                    ) : (
                        <div className="mt-8 rounded-xl border border-dashed px-6 py-12 text-center">
                            <h2 className="font-medium">Noch kein Workspace vorhanden</h2>
                            <p className="mt-2 text-sm text-muted-foreground">
                                Erstelle einen Workspace für deine Dokumente.
                            </p>
                        </div>
                    )}
                    <RecentWorkspaceArticles articles={recentArticles} />
                </section>
                <CreateWorkspaceDialog open={creating} onOpenChange={setCreating} />
                {editing && (
                    <RenameWorkspaceDialog
                        workspace={editing}
                        open
                        onOpenChange={(open) => {
                            if (!open) setEditing(null);
                        }}
                    />
                )}
            </WorkspaceShell>
        </>
    );
}

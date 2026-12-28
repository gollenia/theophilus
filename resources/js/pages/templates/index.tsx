import { Head, Link, router } from '@inertiajs/react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { useConfirmation } from '@/components/ui/confirm-dialog';
import { type ArticleTreeItem, WorkspaceShell, type WorkspaceSummary } from '@/components/workspace/WorkspaceShell';
import { destroy as destroyArticle, show as showArticle } from '@/routes/articles';
import { store } from '@/routes/templates';

type Template = { id: number; title: string };

export default function TemplatesIndex({
    workspace,
    workspaces,
    articles,
    templates,
}: {
    workspace: WorkspaceSummary;
    workspaces: WorkspaceSummary[];
    articles: ArticleTreeItem[];
    templates: Template[];
}) {
    const { t: tLib } = useTranslation('library');
    const ask = useConfirmation();

    return (
        <>
            <Head title={tLib('templates')} />
            <WorkspaceShell workspace={workspace} workspaces={workspaces} articles={articles}>
                <section className="mx-auto max-w-3xl px-6 py-10 sm:px-10">
                    <div className="flex items-center justify-between gap-4">
                        <h1 className="text-2xl font-semibold">{tLib('templates')}</h1>
                        {workspace.role !== 'viewer' && (
                            <Button onClick={() => router.post(store.url({ workspace }))}>{tLib('newTemplate')}</Button>
                        )}
                    </div>
                    {templates.length === 0 && <p className="mt-6 text-muted-foreground">{tLib('noTemplates')}</p>}
                    <ul className="mt-6 divide-y">
                        {templates.map((template) => (
                            <li key={template.id} className="flex items-center gap-2 py-2">
                                <Link
                                    className="flex-1 rounded px-2 py-2 hover:bg-accent"
                                    href={showArticle.url({ workspace, article: template })}
                                >
                                    {template.title || tLib('untitled')}
                                </Link>
                                {workspace.role === 'owner' && (
                                    <Button
                                        variant="ghost"
                                        onClick={async () => {
                                            if (await ask(tLib('deleteTemplate', { name: template.title })))
                                                router.delete(destroyArticle.url({ workspace, article: template }), {
                                                    preserveScroll: true,
                                                });
                                        }}
                                    >
                                        {tLib('delete')}
                                    </Button>
                                )}
                            </li>
                        ))}
                    </ul>
                </section>
            </WorkspaceShell>
        </>
    );
}

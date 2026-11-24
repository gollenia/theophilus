import { Head } from '@inertiajs/react';

import { WorkspaceShell, type ArticleTreeItem, type WorkspaceSummary } from '@/components/workspace/WorkspaceShell';
import { CollectionTableView } from '@/components/views/table/CollectionTableView';
import type { CollectionEntry, CollectionProperty, SortRule } from '@/components/views/table/types';

interface Collection {
    id: number;
    name: string;
    description?: string | null;
}

interface CollectionShowProps {
    workspace: WorkspaceSummary;
    workspaces: WorkspaceSummary[];
    articles: ArticleTreeItem[];
    collection: Collection;
    entries: CollectionEntry[];
    properties: CollectionProperty[];
    view: { query_definition: { sorts?: SortRule[] } | null };
}

export default function CollectionShow({ articles, collection, entries, properties, view, workspace, workspaces }: CollectionShowProps) {
    return (
        <>
            <Head title={collection.name} />
            <WorkspaceShell activeArticleTitle={collection.name} articles={articles} workspace={workspace} workspaces={workspaces}>
                <section className="w-full px-10 py-12">
                    <p className="text-sm text-muted-foreground">Collection</p>
                    <h1 className="mt-1 text-3xl font-semibold tracking-tight">{collection.name}</h1>
                    {collection.description && <p className="mt-3 text-muted-foreground">{collection.description}</p>}
                    <div className="mt-8"><CollectionTableView collection={collection} entries={entries} properties={properties} view={view} workspace={workspace} /></div>
                </section>
            </WorkspaceShell>
        </>
    );
}

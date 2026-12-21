import { Head, Link, router } from '@inertiajs/react';
import { ArrowLeft, Globe, Pencil, Plus, Search, SquareCheck, Tags, Trash2, UserRound } from 'lucide-react';
import { useState } from 'react';
import { TagBadge } from '@/components/tags/TagBadge';
import { TagEditor } from '@/components/tags/TagEditor';
import { api, scopeName, type Tag, tagError, useTags } from '@/components/tags/tags';
import ArticleIcon from '@/components/tree/ArticleIcon';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Input } from '@/components/ui/input';
import { ListFilterPopover } from '@/components/ui/list-filter-popover';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { WorkspaceFilterButton } from '@/components/workspace/WorkspaceFilterButton';
import { WorkspaceIcon } from '@/components/workspace/WorkspaceIcon';
import { WorkspaceSelect } from '@/components/workspace/WorkspaceSelect';
import { WorkspaceShell, type WorkspaceSummary } from '@/components/workspace/WorkspaceShell';

const types = { article: 'Artikel', task: 'Aufgabe', block: 'Block', text: 'Textstelle', label: 'Inline-Tag' };
type Hit = {
    kind: keyof typeof types;
    id: number;
    title: string;
    workspace?: string;
    workspace_id?: number;
    url: string;
    icon?: string | null;
    icon_type?: string | null;
    icon_url?: string | null;
    excerpt?: string | null;
    orphan?: boolean;
    article_id?: number;
};
type Props = { workspaces: WorkspaceSummary[]; selectedId: number | null; hits: Hit[] };
export default function TagsPage({ workspaces, ...data }: Props) {
    return (
        <WorkspaceShell workspaces={workspaces}>
            <Overview workspaces={workspaces} key={data.selectedId ?? 0} {...data} />
        </WorkspaceShell>
    );
}
function Overview({ selectedId, hits, workspaces }: Props) {
    const store = useTags();
    const [filter, set] = useState('');
    const [scope, choose] = useState('all');
    const [kind, select] = useState('all');
    const [deleting, setDeleting] = useState<Tag | null>(null);
    const [editing, edit] = useState<Tag | null>(null);
    if (!store) return null;
    const { admin, workspaces: scopes, tags } = store.catalog;
    const current = tags.find((t) => t.id === selectedId);
    const match = (s: string) => s.toLowerCase().includes(filter.trim().toLowerCase());
    const grouped = new Map<string, Tag[]>();
    for (const tag of tags) {
        const key = String(tag.workspace_id ?? tag.scope);
        if (!match(tag.name) || (scope !== 'all' && scope !== key)) continue;
        const group = grouped.get(key) ?? [];
        group.push(tag);
        grouped.set(key, group);
    }
    const groups = [
        { key: 'global', name: 'Global', icon: <Globe aria-hidden className="size-4" /> },
        { key: 'personal', name: 'Persönlich', icon: <UserRound aria-hidden className="size-4" /> },
        ...workspaces.map((workspace) => ({
            key: String(workspace.id),
            name: workspace.name,
            icon: <WorkspaceIcon workspace={workspace} />,
        })),
    ];
    const results = hits.filter(
        (h) =>
            (scope === 'all' || String(h.workspace_id) === scope) &&
            (kind === 'all' || kind === h.kind) &&
            match(`${h.title} ${h.excerpt ?? ''}`),
    );
    const hitSpaces = new Map<number, WorkspaceSummary>();
    for (const hit of hits) {
        if (!hit.workspace_id || hitSpaces.has(hit.workspace_id)) continue;
        // A shared article may belong to a workspace outside the user's memberships.
        const space = workspaces.find((w) => w.id === hit.workspace_id);
        if (space) hitSpaces.set(space.id, space);
        else if (hit.workspace)
            hitSpaces.set(hit.workspace_id, { id: hit.workspace_id, name: hit.workspace, slug: '' });
    }
    const target = scopes.find((w) => String(w.id) === scope && (w.role === 'owner' || w.role === 'editor'));
    function actions(tag: Tag) {
        const role = scopes.find((w) => w.id === tag.workspace_id)?.role;
        if (tag.scope === 'global' ? !admin : tag.scope === 'workspace' && role !== 'owner' && role !== 'editor')
            return null;
        return (
            <div className="flex items-center">
                <Button variant="ghost" size="icon-sm" aria-label={`${tag.name} bearbeiten`} onClick={() => edit(tag)}>
                    <Pencil />
                </Button>
                {role !== 'editor' && (
                    <Button
                        variant="ghost"
                        size="icon-sm"
                        aria-label={`${tag.name} löschen`}
                        onClick={() => setDeleting(tag)}
                    >
                        <Trash2 />
                    </Button>
                )}
            </div>
        );
    }
    return (
        <div className="mx-auto max-w-4xl space-y-6 px-4 py-8 sm:px-8">
            <Head title={current?.name ?? 'Tags'} />
            {selectedId && (
                <Link href="/tags" className="inline-flex items-center gap-2 text-sm text-muted-foreground">
                    <ArrowLeft className="size-4" />
                    Alle Tags
                </Link>
            )}
            <header className="flex flex-wrap items-center justify-between gap-3">
                {current ? (
                    <>
                        <h1 className="flex min-w-0 items-center gap-2">
                            <TagBadge tag={current} />
                            <span className="text-sm text-muted-foreground">{scopeName(current, scopes)}</span>
                        </h1>
                        {actions(current)}
                    </>
                ) : (
                    <h1 className="flex items-center gap-2 text-2xl font-semibold">
                        <Tags />
                        Tags
                    </h1>
                )}
                {!selectedId && (
                    <Button
                        onClick={() =>
                            edit({
                                id: 0,
                                name: '',
                                color: 'blue',
                                icon: 'Tag',
                                scope: target ? 'workspace' : admin && scope === 'global' ? 'global' : 'personal',
                                workspace_id: target?.id ?? null,
                            })
                        }
                    >
                        <Plus />
                        Neuer Tag
                    </Button>
                )}
            </header>
            <div className="flex flex-wrap gap-2">
                <div className="relative min-w-36 flex-1">
                    <Search
                        aria-hidden
                        className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
                    />
                    <Input
                        type="search"
                        className={`pl-8 ${selectedId ? 'h-8 border-neutral-300 dark:border-neutral-700' : ''}`}
                        aria-label="Suche"
                        placeholder={selectedId ? 'Fundstellen suchen …' : 'Tags suchen …'}
                        value={filter}
                        onChange={(e) => set(e.target.value)}
                    />
                </div>
                {!selectedId ? (
                    <WorkspaceSelect
                        label="Bereich"
                        className="max-w-full"
                        workspaces={workspaces}
                        includeAll
                        includeGlobal
                        includePersonal
                        value={scope}
                        onChange={choose}
                    />
                ) : (
                    <ListFilterPopover
                        active={scope !== 'all' || kind !== 'all'}
                        onReset={() => {
                            choose('all');
                            select('all');
                            set('');
                        }}
                    >
                        {hitSpaces.size > 0 && (
                            <div className="grid gap-1">
                                Workspace
                                <WorkspaceSelect
                                    className="w-full"
                                    workspaces={[...hitSpaces.values()]}
                                    includeAll
                                    value={scope}
                                    onChange={choose}
                                />
                            </div>
                        )}
                        <div className="grid gap-1">
                            Typ
                            <Select value={kind} onValueChange={(value) => value && select(value)}>
                                <SelectTrigger className="w-full" aria-label="Typ">
                                    <SelectValue>{types[kind as keyof typeof types] ?? 'Alle Typen'}</SelectValue>
                                </SelectTrigger>
                                <SelectContent alignItemWithTrigger={false}>
                                    <SelectItem value="all">Alle Typen</SelectItem>
                                    {Object.entries(types).map(([key, name]) => (
                                        <SelectItem key={key} value={key}>
                                            {name}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>
                    </ListFilterPopover>
                )}
            </div>
            {!selectedId ? (
                <div className="space-y-7">
                    {groups.map(({ key, name, icon }) => {
                        const items = grouped.get(key);
                        if (!items) return null;
                        return (
                            <section key={key} aria-label={name}>
                                <h2 className="mb-3 flex items-center gap-2 text-sm font-medium text-muted-foreground">
                                    {icon}
                                    <span className="truncate">{name}</span>
                                </h2>
                                <div className="flex flex-wrap gap-2">
                                    {items.map((tag) => (
                                        <Link
                                            key={tag.id}
                                            href={`/tags/${tag.id}`}
                                            title={tag.name}
                                            className="inline-flex max-w-full rounded-full transition-shadow hover:ring-2 hover:ring-neutral-300 focus-visible:ring-2 focus-visible:ring-ring dark:hover:ring-neutral-700"
                                        >
                                            <TagBadge tag={tag} />
                                        </Link>
                                    ))}
                                </div>
                            </section>
                        );
                    })}
                </div>
            ) : (
                <ul aria-label="Fundstellen">
                    {results.map((h) => {
                        const space = h.workspace_id ? hitSpaces.get(h.workspace_id) : undefined;
                        const active = scope === String(h.workspace_id);
                        return (
                            <li
                                key={h.kind + h.id}
                                className="min-w-0 border-b border-neutral-300 px-2 py-5 transition-colors hover:bg-muted/30 dark:border-neutral-700"
                            >
                                <div className="flex items-start gap-3">
                                    <Link
                                        href={h.url}
                                        className="flex min-w-0 flex-1 items-start gap-3 rounded-sm focus-visible:outline-ring"
                                    >
                                        <span className="mt-0.5 grid size-5 shrink-0 place-items-center text-muted-foreground">
                                            {h.kind === 'task' ? (
                                                <SquareCheck aria-hidden className="size-5" />
                                            ) : (
                                                <ArticleIcon
                                                    article={h}
                                                    uploadUrl={h.icon_url ?? undefined}
                                                    loading="lazy"
                                                    className="flex size-5 items-center justify-center object-contain"
                                                />
                                            )}
                                        </span>
                                        <span className="min-w-0">
                                            <span className="block font-medium wrap-anywhere">
                                                {h.title || 'Ohne Titel'}
                                            </span>
                                            <span className="mt-1 block text-sm text-muted-foreground wrap-anywhere">
                                                {[types[h.kind], space?.name].filter(Boolean).join(' · ')}
                                            </span>
                                            {h.kind !== 'label' && h.excerpt && (
                                                <span className="mt-1 line-clamp-2 text-sm text-muted-foreground wrap-anywhere">
                                                    {h.excerpt}
                                                </span>
                                            )}
                                        </span>
                                    </Link>
                                    {space && (
                                        <WorkspaceFilterButton
                                            workspace={space}
                                            selected={active}
                                            onClick={() => choose(active ? 'all' : String(space.id))}
                                        />
                                    )}
                                </div>
                                {h.orphan && (
                                    <div className="ml-8 flex flex-wrap items-center gap-3 text-sm">
                                        <span className="text-amber-600">Verwaist</span>
                                        <Link className="underline" href={h.url}>
                                            Neu zuordnen
                                        </Link>
                                        <Button
                                            variant="link"
                                            size="sm"
                                            className="px-0"
                                            type="button"
                                            onClick={async () => {
                                                try {
                                                    await api(`/tag-links/${h.article_id}/${h.id}`, 'delete');
                                                    router.reload();
                                                } catch (e) {
                                                    tagError(e);
                                                }
                                            }}
                                        >
                                            Entfernen
                                        </Button>
                                    </div>
                                )}
                            </li>
                        );
                    })}
                </ul>
            )}
            {!(selectedId ? results.length : grouped.size) && (
                <p className="py-10 text-center text-sm text-muted-foreground">
                    {selectedId ? 'Keine Fundstellen' : 'Keine Tags gefunden'}
                </p>
            )}
            {deleting && (
                <ConfirmDialog
                    title="Tag löschen?"
                    description={`„${deleting.name}“ und alle zugehörigen Verknüpfungen werden gelöscht. Die verknüpften Inhalte bleiben erhalten.`}
                    confirmLabel="Tag löschen"
                    onCancel={() => setDeleting(null)}
                    onConfirm={async () => {
                        try {
                            await api(`/tags/${deleting.id}`, 'delete');
                            setDeleting(null);
                            router.visit('/tags');
                        } catch (e) {
                            tagError(e);
                        }
                    }}
                />
            )}
            {editing && (
                <TagEditor
                    initial={editing}
                    spaces={scopes}
                    admin={admin}
                    close={() => edit(null)}
                    save={async (t) => {
                        await api(t.id ? `/tags/${t.id}` : '/tags', t.id ? 'patch' : 'post', t);
                        await store.reload();
                        if (selectedId) router.reload();
                    }}
                />
            )}
        </div>
    );
}

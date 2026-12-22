import { Head, Link, router, useRemember } from '@inertiajs/react';
import { ArrowLeft, Globe, Pencil, Plus, Search, SquareCheck, Tags, Trash2, UserRound } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { TagBadge, TagIcon } from '@/components/tags/TagBadge';
import { TagEditor } from '@/components/tags/TagEditor';
import { api, scopeName, type Tag, tagError, useTags } from '@/components/tags/tags';
import ArticleIcon from '@/components/tree/ArticleIcon';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Input } from '@/components/ui/input';
import { ListFilterPopover } from '@/components/ui/list-filter-popover';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useMobileSidebar } from '@/components/workspace/useMobileSidebar';
import { WorkspaceFilterButton } from '@/components/workspace/WorkspaceFilterButton';
import { WorkspaceIcon, WorkspaceIconBadge } from '@/components/workspace/WorkspaceIcon';
import { WorkspaceSelect } from '@/components/workspace/WorkspaceSelect';
import { WorkspaceShell, type WorkspaceSummary } from '@/components/workspace/WorkspaceShell';
import { colorStyle } from '@/lib/color-palette';

type Hit = {
    kind: 'article' | 'task' | 'block' | 'text' | 'label';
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
    const [listFilter, setListFilter] = useRemember('', 'tags.search');
    const [listScope, setListScope] = useRemember('all', 'tags.scope');
    return (
        <WorkspaceShell workspaces={workspaces}>
            <Overview
                workspaces={workspaces}
                key={data.selectedId ?? 0}
                {...data}
                list={{ filter: listFilter, set: setListFilter, scope: listScope, choose: setListScope }}
            />
        </WorkspaceShell>
    );
}
type Filters = { filter: string; set: (value: string) => void; scope: string; choose: (value: string) => void };
function Overview({ selectedId, hits, workspaces, list }: Props & { list: Filters }) {
    const mobile = useMobileSidebar();
    const { t: tLib } = useTranslation('library');

    const { t: common } = useTranslation('common');
    const types: Record<Hit['kind'], string> = {
        article: tLib('article'),
        task: tLib('task'),
        block: tLib('block'),
        text: tLib('textPassage'),
        label: tLib('inlineTag'),
    };
    const store = useTags();
    const [hitFilter, setHitFilter] = useState('');
    const [hitScope, setHitScope] = useState('all');
    const { filter, set, scope, choose } = selectedId
        ? { filter: hitFilter, set: setHitFilter, scope: hitScope, choose: setHitScope }
        : list;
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
        { key: 'global', name: common('workspace.global'), icon: <Globe aria-hidden className="size-4" /> },
        { key: 'personal', name: common('workspace.personal'), icon: <UserRound aria-hidden className="size-4" /> },
        ...workspaces.map((workspace) => ({
            key: String(workspace.id),
            name: workspace.name,
            icon: mobile ? <WorkspaceIconBadge workspace={workspace} /> : <WorkspaceIcon workspace={workspace} />,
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
                <Button
                    variant="ghost"
                    size="icon-sm"
                    className="max-md:size-11 max-md:[&_svg]:size-5"
                    aria-label={tLib('editNamed', { name: tag.name })}
                    onClick={() => edit(tag)}
                >
                    <Pencil />
                </Button>
                {role !== 'editor' && (
                    <Button
                        variant="ghost"
                        size="icon-sm"
                        className="max-md:size-11 max-md:[&_svg]:size-5"
                        aria-label={tLib('deleteNamed', { name: tag.name })}
                        onClick={() => setDeleting(tag)}
                    >
                        <Trash2 />
                    </Button>
                )}
            </div>
        );
    }
    return (
        <div className="mx-auto max-w-4xl space-y-6 px-4 py-8 max-md:space-y-4 max-md:py-3 md:px-8">
            <Head title={current?.name ?? tLib('tags')} />
            {selectedId && (
                <div className="flex items-center justify-between">
                    <Link
                        href="/tags"
                        preserveState={mobile}
                        className="inline-flex items-center gap-2 text-sm text-muted-foreground max-md:min-h-11 max-md:pr-3"
                    >
                        <ArrowLeft className="size-4" />
                        {tLib('allTags')}
                    </Link>
                    {mobile && current && actions(current)}
                </div>
            )}
            <header className="flex flex-wrap items-center justify-between gap-3">
                {current ? (
                    <>
                        <h1 className="flex min-w-0 items-center gap-2 max-md:flex-col max-md:items-start">
                            {mobile ? (
                                <span className="flex w-full items-start gap-2 text-xl font-semibold">
                                    <span
                                        className={`grid size-8 shrink-0 place-items-center rounded-full text-base [&_svg]:size-4 ${colorStyle(current.color).icon}`}
                                    >
                                        <TagIcon tag={current} />
                                    </span>
                                    <span className="min-w-0 wrap-anywhere">{current.name}</span>
                                </span>
                            ) : (
                                <TagBadge tag={current} />
                            )}
                            <span className="text-sm text-muted-foreground wrap-anywhere max-md:pl-10">
                                {scopeName(current, scopes)}
                            </span>
                        </h1>
                        {!mobile && actions(current)}
                    </>
                ) : (
                    <h1 className="flex items-center gap-2 text-2xl font-semibold max-md:text-xl">
                        <Tags className="max-md:hidden" />
                        {tLib('tags')}
                    </h1>
                )}
                {!selectedId && (
                    <Button
                        className="max-md:h-11"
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
                        {common('tags.new')}
                    </Button>
                )}
            </header>
            <div className="flex flex-wrap gap-2">
                <div
                    className={`relative min-w-36 flex-1 max-md:min-w-0 ${!selectedId ? 'max-[360px]:basis-full' : ''}`}
                >
                    <Search
                        aria-hidden
                        className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
                    />
                    <Input
                        type="search"
                        className={`pl-8 max-md:h-11 ${selectedId ? 'h-8 border-neutral-300 dark:border-neutral-700' : ''}`}
                        aria-label={tLib('search')}
                        placeholder={selectedId ? tLib('hitsHint') : common('tags.placeholder')}
                        value={filter}
                        onChange={(e) => set(e.target.value)}
                    />
                </div>
                {!selectedId ? (
                    <WorkspaceSelect
                        label={common('tags.scope')}
                        className="max-w-full max-md:data-[size=default]:h-11 min-[360px]:max-md:max-w-[45%] max-[360px]:w-full"
                        workspaces={workspaces}
                        includeAll
                        includeGlobal
                        includePersonal
                        value={scope}
                        onChange={choose}
                    />
                ) : (
                    <ListFilterPopover
                        compact={mobile}
                        active={scope !== 'all' || kind !== 'all'}
                        onReset={() => {
                            choose('all');
                            select('all');
                            set('');
                        }}
                    >
                        {hitSpaces.size > 0 && (
                            <div className="grid gap-1">
                                {tLib('workspace')}
                                <WorkspaceSelect
                                    className="w-full max-md:data-[size=default]:h-11"
                                    workspaces={[...hitSpaces.values()]}
                                    includeAll
                                    value={scope}
                                    onChange={choose}
                                />
                            </div>
                        )}
                        <div className="grid gap-1">
                            {tLib('type')}
                            <Select value={kind} onValueChange={(value) => value && select(value)}>
                                <SelectTrigger
                                    className="w-full max-md:data-[size=default]:h-11"
                                    aria-label={tLib('type')}
                                >
                                    <SelectValue>{types[kind as keyof typeof types] ?? tLib('allTypes')}</SelectValue>
                                </SelectTrigger>
                                <SelectContent alignItemWithTrigger={false}>
                                    <SelectItem value="all">{tLib('allTypes')}</SelectItem>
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
                <div className="space-y-7 max-md:space-y-5">
                    {groups.map(({ key, name, icon }) => {
                        const items = grouped.get(key);
                        if (!items) return null;
                        return (
                            <section key={key} aria-label={name}>
                                <h2 className="mb-3 max-md:mb-1 flex items-center gap-2 text-sm font-medium text-muted-foreground">
                                    {icon}
                                    <span className="truncate">{name}</span>
                                </h2>
                                <div className="flex flex-wrap gap-2 max-md:gap-y-0.5">
                                    {items.map((tag) => (
                                        <Link
                                            key={tag.id}
                                            href={`/tags/${tag.id}`}
                                            preserveState={mobile}
                                            title={tag.name}
                                            className="inline-flex max-w-full items-center max-md:min-h-11 rounded-full transition-shadow hover:ring-2 hover:ring-neutral-300 focus-visible:ring-2 focus-visible:ring-ring dark:hover:ring-neutral-700"
                                        >
                                            <TagBadge tag={tag} prominent />
                                        </Link>
                                    ))}
                                </div>
                            </section>
                        );
                    })}
                </div>
            ) : (
                <ul aria-label={tLib('hits')}>
                    {results.map((h) => {
                        const space = h.workspace_id ? hitSpaces.get(h.workspace_id) : undefined;
                        const active = scope === String(h.workspace_id);
                        return (
                            <li
                                key={h.kind + h.id}
                                className="min-w-0 border-b border-neutral-300 px-2 py-5 max-md:px-0 max-md:py-4 transition-colors hover:bg-muted/30 dark:border-neutral-700"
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
                                                {h.title || tLib('noTitle')}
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
                                        <span className="text-amber-600">{tLib('orphaned')}</span>
                                        <Link className="underline" href={h.url}>
                                            {tLib('reassign')}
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
                                            {tLib('remove')}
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
                    {selectedId ? tLib('noHits') : tLib('noTags')}
                </p>
            )}
            {deleting && (
                <ConfirmDialog
                    title={tLib('confirmDeleteTag')}
                    description={tLib('deleteTagHint', { name: deleting.name })}
                    confirmLabel={tLib('deleteTag')}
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

import { Head, Link, router } from '@inertiajs/react';
import { ArrowLeft, ChevronRight, Pencil, Plus, Tags, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { TagBadge } from '@/components/tags/TagBadge';
import { TagEditor } from '@/components/tags/TagEditor';
import { api, scopeName, type Tag, tagError, useTags } from '@/components/tags/tags';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { WorkspaceShell, type WorkspaceSummary } from '@/components/workspace/WorkspaceShell';

const types = { article: 'Artikel', task: 'Aufgabe', block: 'Block', text: 'Textstelle', label: 'Inline-Tag' };
type Hit = {
    kind: keyof typeof types;
    id: number;
    title: string;
    workspace?: string;
    url: string;
    excerpt?: string;
    orphan?: boolean;
    article_id?: number;
};
type Props = { workspaces: WorkspaceSummary[]; selectedId: number | null; hits: Hit[] };
export default function TagsPage({ workspaces, ...data }: Props) {
    return (
        <WorkspaceShell workspaces={workspaces}>
            <Overview key={data.selectedId ?? 0} {...data} />
        </WorkspaceShell>
    );
}
function Overview({ selectedId, hits }: Omit<Props, 'workspaces'>) {
    const store = useTags();
    const [filter, set] = useState('');
    const [scope, choose] = useState('');
    const [kind, select] = useState('');
    const [editing, edit] = useState<Tag | null>(null);
    if (!store) return null;
    const { admin, workspaces, tags } = store.catalog;
    const current = tags.find((t) => t.id === selectedId);
    const match = (s: string) => s.toLowerCase().includes(filter.trim().toLowerCase());
    const filtered = tags.filter((t) => match(t.name) && (!scope || scope === String(t.workspace_id ?? t.scope)));
    const results = hits.filter(
        (h) =>
            (!scope || h.workspace === scope) && (!kind || kind === h.kind) && match(`${h.title} ${h.excerpt ?? ''}`),
    );
    const options = selectedId
        ? [...new Set(hits.flatMap((h) => (h.workspace ? [h.workspace] : [])))].map((w) => [w, w])
        : [['personal', 'Persönlich'], ...workspaces.map((w) => [String(w.id), w.name]), ['global', 'Global']];
    function actions(tag: Tag) {
        const role = workspaces.find((w) => w.id === tag.workspace_id)?.role;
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
                        onClick={async () => {
                            if (!confirm(`„${tag.name}“ und alle zugehörigen Verknüpfungen löschen?`)) return;
                            try {
                                await api(`/tags/${tag.id}`, 'delete');
                                if (selectedId) router.visit('/tags');
                                else await store?.reload();
                            } catch (e) {
                                tagError(e);
                            }
                        }}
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
                            <span className="text-sm text-muted-foreground">{scopeName(current, workspaces)}</span>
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
                    <Button onClick={() => edit({ id: 0, name: '', color: 'blue', icon: 'Tag', scope: 'personal' })}>
                        <Plus />
                        Neuer Tag
                    </Button>
                )}
            </header>
            <div className="flex flex-wrap gap-2">
                <Input
                    className="min-w-36 flex-1"
                    aria-label="Suche"
                    placeholder={selectedId ? 'Fundstellen suchen …' : 'Tags suchen …'}
                    value={filter}
                    onChange={(e) => set(e.target.value)}
                />
                <select
                    className="max-w-full rounded-md border bg-background px-2 py-1 text-sm"
                    aria-label="Bereich"
                    value={scope}
                    onChange={(e) => choose(e.target.value)}
                >
                    <option value="">{selectedId ? 'Alle Workspaces' : 'Alle Bereiche'}</option>
                    {options.map(([id, n]) => (
                        <option key={id} value={id}>
                            {n}
                        </option>
                    ))}
                </select>
                {selectedId && (
                    <select
                        className="rounded-md border bg-background px-2 py-1 text-sm"
                        aria-label="Typ"
                        value={kind}
                        onChange={(e) => select(e.target.value)}
                    >
                        <option value="">Alle Typen</option>
                        {Object.entries(types).map(([k, n]) => (
                            <option key={k} value={k}>
                                {n}
                            </option>
                        ))}
                    </select>
                )}
            </div>
            <div className="divide-y border-y">
                {!selectedId
                    ? filtered.map((t) => (
                          <div key={t.id} className="flex items-center gap-2">
                              <Link
                                  className="flex min-w-0 flex-1 items-center justify-between gap-2 py-3 hover:bg-accent/40"
                                  href={`/tags/${t.id}`}
                              >
                                  <TagBadge tag={t} />
                                  <span className="truncate text-sm text-muted-foreground">
                                      {scopeName(t, workspaces)}
                                  </span>
                              </Link>
                              {actions(t)}
                          </div>
                      ))
                    : results.map((h) => (
                          <div key={h.kind + h.id} className="py-3">
                              <Link className="flex items-center justify-between gap-3 hover:underline" href={h.url}>
                                  <span className="min-w-0">
                                      <span className="text-xs text-muted-foreground">
                                          {[types[h.kind], h.workspace].filter(Boolean).join(' · ')}
                                      </span>
                                      <strong className="block truncate">{h.title || 'Ohne Titel'}</strong>
                                      {h.excerpt && <span className="line-clamp-3 text-sm">{h.excerpt}</span>}
                                  </span>
                                  <ChevronRight className="size-4 shrink-0" />
                              </Link>
                              {h.orphan && (
                                  <div className="mt-2 flex flex-wrap items-center gap-3 text-sm">
                                      <span className="text-amber-600">Verwaist</span>
                                      <Link className="underline" href={h.url}>
                                          Neu zuordnen
                                      </Link>
                                      <button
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
                                      </button>
                                  </div>
                              )}
                          </div>
                      ))}
                {!(selectedId ? results : filtered).length && (
                    <p className="py-10 text-center text-sm text-muted-foreground">
                        {selectedId ? 'Keine Fundstellen' : 'Keine Tags gefunden'}
                    </p>
                )}
            </div>
            {editing && (
                <TagEditor
                    initial={editing}
                    spaces={workspaces}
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

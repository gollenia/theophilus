import { Link } from '@inertiajs/react';
import { Check, Plus, Tags } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { TagBadge } from './TagBadge';
import { TagEditor } from './TagEditor';
import { api, scopeName, type Tag, type Target, tagError, useTags } from './tags';
export function TagSelector({
    selected,
    toggle,
    close,
    task,
    literal,
    sharedOnly = false,
    personalOnly = false,
}: {
    selected: number[];
    toggle: (tag: Tag) => Promise<void> | void;
    close: () => void;
    task?: { tags: Tag[]; create: (tag: Tag) => Promise<void> };
    literal?: (suffix: string) => void;
    sharedOnly?: boolean;
    personalOnly?: boolean;
}) {
    const store = useTags();
    const [filter, set] = useState('');
    const [editing, edit] = useState(false);
    const [busy, wait] = useState(false);
    const spaces =
        task || personalOnly
            ? []
            : (store?.catalog.workspaces.filter((w) => w.id === store.workspaceId && store.canWrite) ?? []);
    const admin = !personalOnly && !task && !!store?.catalog.admin && !!store.canWrite;
    const options =
        task?.tags ??
        store?.tags.filter((t) => (t.scope === 'personal' ? !sharedOnly : !personalOnly && store.canWrite)) ??
        [];
    const visible = options.filter((t) => t.name.toLocaleLowerCase().includes(filter.trim().toLocaleLowerCase()));
    async function choose(t: Tag) {
        if (busy) return;
        wait(true);
        try {
            await toggle(t);
        } catch (e) {
            tagError(e);
        } finally {
            wait(false);
        }
    }
    return (
        <Dialog
            open
            onOpenChange={(v) => {
                if (!v && !editing) close();
            }}
        >
            <DialogContent className="sm:max-w-sm" onClick={(e) => e.stopPropagation()}>
                <DialogTitle>Tags auswählen</DialogTitle>
                <Input
                    placeholder="Tags suchen …"
                    aria-label="Tags suchen"
                    value={filter}
                    onChange={(e) => set(e.target.value)}
                    onKeyDown={(e) => {
                        if (literal && !filter && (e.key === ' ' || e.key === '#')) {
                            e.preventDefault();
                            literal(e.key);
                            return;
                        }
                        if (e.key === 'Enter') {
                            e.preventDefault();
                            if (visible[0]) void choose(visible[0]);
                            else edit(true);
                        }
                    }}
                />
                {literal && (
                    <button
                        type="button"
                        className="text-left text-xs text-muted-foreground hover:underline"
                        onClick={() => literal(filter)}
                    >
                        Als Text einfügen · #{filter}
                    </button>
                )}
                <div className="max-h-[45svh] overflow-y-auto">
                    {visible.map((t) => (
                        <button
                            type="button"
                            disabled={busy}
                            key={t.id}
                            aria-pressed={selected.includes(t.id)}
                            onClick={() => void choose(t)}
                            className="flex w-full items-center gap-2 rounded-md p-2 text-sm hover:bg-accent"
                        >
                            <TagBadge tag={t} />
                            <span className="ml-auto truncate text-xs text-muted-foreground">
                                {scopeName(t, spaces)}
                            </span>
                            {selected.includes(t.id) && <Check className="size-4 shrink-0" />}
                        </button>
                    ))}
                    {!visible.length && <p className="p-2 text-sm text-muted-foreground">Keine passenden Tags</p>}
                </div>
                {(!sharedOnly || spaces.length > 0 || admin) && (
                    <button
                        type="button"
                        className="flex items-center gap-2 border-t pt-3 text-sm"
                        onClick={() => edit(true)}
                    >
                        <Plus className="size-4" />
                        Neuer Tag
                    </button>
                )}
                {editing && (
                    <TagEditor
                        initial={{
                            id: 0,
                            name: filter,
                            color: 'blue',
                            icon: 'Tag',
                            scope: sharedOnly ? 'workspace' : 'personal',
                            workspace_id: sharedOnly ? spaces[0]?.id : null,
                        }}
                        personal={!sharedOnly}
                        spaces={spaces}
                        admin={admin}
                        close={() => edit(false)}
                        save={async (t) => {
                            if (task) {
                                await task.create(t);
                            } else {
                                const tag = await api<Tag>('/tags', 'post', t);
                                await store?.reload();
                                await choose(tag);
                            }
                            set('');
                        }}
                    />
                )}
            </DialogContent>
        </Dialog>
    );
}
export function AssignedTags({
    articleId,
    target = { kind: 'article' },
    readOnly = false,
}: {
    articleId: number;
    target?: Target;
    readOnly?: boolean;
}) {
    const store = useTags();
    const load = store?.load;
    useEffect(() => {
        if (articleId) load?.(articleId);
    }, [articleId, load]);
    const [open, show] = useState(false);
    if (!store) return null;
    const links = (store.map[articleId] ?? []).filter(
        (l) => !l.orphan && l.kind === target.kind && (!target.block_id || target.block_id === l.block_id),
    );
    return (
        <div className="flex min-w-0 flex-wrap items-center gap-1">
            {links.map((link) => {
                const tag = store.tags.find((t) => t.id === link.tag_id);
                return (
                    tag && (
                        <Link
                            key={link.id}
                            href={`/tags/${tag.id}`}
                            className="min-w-0 max-w-full"
                            onClick={(e) => e.stopPropagation()}
                        >
                            <TagBadge tag={tag} />
                        </Link>
                    )
                );
            })}
            {!readOnly && (
                <button
                    title="Tags auswählen"
                    aria-label="Tags auswählen"
                    type="button"
                    className="rounded-full p-1.5 text-muted-foreground hover:bg-accent"
                    onClick={(e) => {
                        e.stopPropagation();
                        show(true);
                    }}
                >
                    <Tags className="size-4" />
                </button>
            )}
            {open && (
                <TagSelector
                    selected={links.map((l) => l.tag_id)}
                    toggle={(t) =>
                        store.toggle(
                            articleId,
                            target,
                            t,
                            links.find((l) => l.tag_id === t.id),
                        )
                    }
                    close={() => show(false)}
                />
            )}
        </div>
    );
}

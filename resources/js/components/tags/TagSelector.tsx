import { Link } from '@inertiajs/react';
import { Check, Plus, TagPlus, Tags } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Separator } from '@/components/ui/separator';
import { TagBadge } from './TagBadge';
import { TagEditor } from './TagEditor';
import { api, scopeName, type Tag, type Target, tagError, useTags } from './tags';
export function TagSelectorTrigger({
    hasTags,
    compact = false,
    onOpen,
}: {
    hasTags: boolean;
    compact?: boolean;
    onOpen: () => void;
}) {
    const { t: tCommon } = useTranslation('common');

    const showLabel = !compact && !hasTags;
    const label = hasTags ? tCommon('tags.choose') : tCommon('tags.add');
    return (
        <Button
            type="button"
            variant="ghost"
            size={showLabel ? 'sm' : 'icon-sm'}
            className="rounded-full text-muted-foreground"
            aria-label={label}
            aria-haspopup="dialog"
            title={showLabel ? undefined : label}
            onClick={(event) => {
                event.stopPropagation();
                onOpen();
            }}
        >
            {hasTags ? <TagPlus className="size-4" /> : <Tags className="size-4" />}
            {showLabel && label}
        </Button>
    );
}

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
    const { t: tCommon } = useTranslation('common');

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
            <DialogContent
                className="gap-3 rounded-2xl border border-neutral-300 bg-neutral-100 p-4 ring-0 sm:max-w-sm dark:border-neutral-700 dark:bg-neutral-900"
                onClick={(e) => e.stopPropagation()}
            >
                <DialogTitle>{tCommon('tags.choose')}</DialogTitle>
                <Card className="min-w-0 gap-3 rounded-lg border border-neutral-200 p-3 shadow-none ring-0 dark:border-neutral-700">
                    <Input
                        placeholder={tCommon('tags.placeholder')}
                        aria-label={tCommon('tags.find')}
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
                    <div className="max-h-[45svh] overflow-y-auto">
                        {visible.map((t) => (
                            <Button
                                variant="ghost"
                                type="button"
                                disabled={busy}
                                key={t.id}
                                aria-pressed={selected.includes(t.id)}
                                onClick={() => void choose(t)}
                                className="w-full justify-start gap-2 px-2"
                            >
                                <TagBadge tag={t} />
                                <span className="ml-auto truncate text-xs text-muted-foreground">
                                    {scopeName(t, spaces)}
                                </span>
                                {selected.includes(t.id) && <Check className="size-4 shrink-0" />}
                            </Button>
                        ))}
                        {!visible.length && (
                            <p className="p-2 text-sm text-muted-foreground">{tCommon('tags.empty')}</p>
                        )}
                    </div>
                </Card>
                {(!sharedOnly || spaces.length > 0 || admin) && (
                    <div className="grid gap-2">
                        <Separator className="bg-neutral-300 dark:bg-neutral-700" />
                        <Button
                            variant="ghost"
                            type="button"
                            className="justify-start gap-2"
                            onClick={() => edit(true)}
                        >
                            <Plus className="size-4" />
                            {tCommon('tags.new')}
                        </Button>
                    </div>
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
function useAssignedTags(articleId: number, target: Target) {
    const store = useTags();
    const load = store?.load;
    useEffect(() => {
        if (articleId) load?.(articleId);
    }, [articleId, load]);
    const links = (store?.map[articleId] ?? []).filter(
        (l) => !l.orphan && l.kind === target.kind && (!target.block_id || target.block_id === l.block_id),
    );
    return { store, links };
}

export function AssignedTagSelector({
    articleId,
    target = { kind: 'article' },
    close,
}: {
    articleId: number;
    target?: Target;
    close: () => void;
}) {
    const { store, links } = useAssignedTags(articleId, target);
    if (!store) return null;
    return (
        <TagSelector
            selected={links.map((link) => link.tag_id)}
            toggle={(tag) =>
                store.toggle(
                    articleId,
                    target,
                    tag,
                    links.find((link) => link.tag_id === tag.id),
                )
            }
            close={close}
        />
    );
}

export function AssignedTags({
    articleId,
    target = { kind: 'article' },
    readOnly = false,
    showEmptyLabel = false,
    vertical = false,
}: {
    articleId: number;
    target?: Target;
    readOnly?: boolean;
    showEmptyLabel?: boolean;
    vertical?: boolean;
}) {
    const { store, links } = useAssignedTags(articleId, target);
    const [open, show] = useState(false);
    if (!store) return null;
    return (
        <div
            className={
                vertical ? 'flex min-w-0 flex-col items-start gap-1.5' : 'flex min-w-0 flex-wrap items-center gap-1'
            }
        >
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
                <TagSelectorTrigger hasTags={links.length > 0} compact={!showEmptyLabel} onOpen={() => show(true)} />
            )}
            {open && <AssignedTagSelector articleId={articleId} target={target} close={() => show(false)} />}
        </div>
    );
}

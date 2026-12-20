import { Link, router, usePage } from '@inertiajs/react';
import { Bot, Check, Inbox, Trash2, UserRound } from 'lucide-react';
import type { Value } from 'platejs';
import { useState } from 'react';
import { StaticImageContext } from '@/components/editor/static/image-base-kit';
import { StaticContent } from '@/components/editor/static/presentation';
import { InboxNotificationPermission } from '@/components/inbox/InboxNotificationPermission';
import ArticleIcon from '@/components/tree/ArticleIcon';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { show as showArticle } from '@/routes/articles';
import { approve, destroy, open } from '@/routes/inbox';
import { page as tasksPage } from '@/routes/tasks';
import { show as showWorkspace } from '@/routes/workspaces';

type InboxType =
    | 'mcp_create'
    | 'mcp_edit'
    | 'article_shared'
    | 'workspace_shared'
    | 'personal_notification'
    | 'article_reminder'
    | 'task_reminder';
export interface InboxItem {
    id: number;
    type: InboxType;
    read_at: string | null;
    created_at: string | null;
    actor: string | null;
    available: boolean;
    can_approve: boolean;
    title: string | null;
    workspace: { name: string; slug: string } | null;
    article_id: number | null;
    task_id?: number | null;
    content?: Value;
    before?: Value | null;
    proposed_icon?: string | null;
}

const kinds: Record<InboxType, { label: string }> = {
    mcp_create: { label: 'Neues Dokument über MCP' },
    mcp_edit: { label: 'Dokumentänderung über MCP' },
    article_shared: { label: 'Dokument geteilt' },
    workspace_shared: { label: 'Workspace geteilt' },
    personal_notification: { label: 'Persönliche Benachrichtigung' },
    article_reminder: { label: 'Seitenerinnerung' },
    task_reminder: { label: 'Aufgabenerinnerung' },
};

function previewValue(value: Value | null | undefined): Value {
    return value?.length ? value : [{ type: 'p', children: [{ text: '' }] }];
}

export function InboxPanel({ items, selected }: { items: InboxItem[]; selected: InboxItem | null }) {
    const { errors } = usePage<{ errors: { proposal?: string } }>().props;
    const [approving, setApproving] = useState(false);
    const isProposal = selected?.type === 'mcp_create' || selected?.type === 'mcp_edit';
    function approveItem(item: InboxItem, openAfter: boolean) {
        router.post(
            approve.url({ inboxItem: item.id }),
            { open_after: openAfter },
            {
                onStart: () => setApproving(true),
                onFinish: () => setApproving(false),
            },
        );
    }
    function removeItem(item: InboxItem) {
        if ((item.type === 'mcp_create' || item.type === 'mcp_edit') && !window.confirm('Diesen Vorschlag ablehnen?'))
            return;
        router.delete(destroy.url({ inboxItem: item.id }));
    }
    return (
        <section className="grid min-h-[calc(100svh-3.5rem)] bg-background md:grid-cols-[minmax(240px,320px)_1fr]">
            <nav
                aria-label="Posteingang"
                className="border-b border-neutral-300 md:border-r md:border-b-0 dark:border-neutral-700"
            >
                <InboxNotificationPermission />
                {items.length ? (
                    items.map((item) => {
                        const { label } = kinds[item.type];
                        const isBot = item.type === 'mcp_create' || item.type === 'mcp_edit';
                        const initials = item.actor
                            ?.split(' ')
                            .map((part) => part[0])
                            .slice(0, 2)
                            .join('')
                            .toUpperCase();
                        return (
                            <button
                                key={item.id}
                                type="button"
                                onClick={() => router.post(open.url({ inboxItem: item.id }))}
                                aria-current={selected?.id === item.id ? 'true' : undefined}
                                className={`flex w-full items-start gap-3 border-b border-neutral-300 px-4 py-3 text-left hover:bg-accent/50 dark:border-neutral-700 ${selected?.id === item.id ? 'bg-accent' : ''}`}
                            >
                                <Avatar aria-hidden="true">
                                    <AvatarFallback>
                                        {isBot ? (
                                            <Bot className="size-4" />
                                        ) : (
                                            initials || <UserRound className="size-4" />
                                        )}
                                    </AvatarFallback>
                                </Avatar>
                                <span className="min-w-0 flex-1">
                                    <span
                                        className={`block truncate text-sm ${!item.read_at ? 'font-semibold' : 'font-medium'}`}
                                    >
                                        {item.title || 'Nicht mehr verfügbar'}
                                    </span>
                                    <span className="mt-1 block truncate text-xs text-muted-foreground">
                                        {label}
                                        {item.actor ? ` · ${item.actor}` : ''}
                                    </span>
                                </span>
                                {!item.read_at && (
                                    <>
                                        <span
                                            className="mt-1.5 size-2 shrink-0 rounded-full bg-blue-400"
                                            aria-hidden="true"
                                        />
                                        <span className="sr-only">Ungelesen</span>
                                    </>
                                )}
                            </button>
                        );
                    })
                ) : (
                    <p className="p-5 text-sm text-muted-foreground">Dein Posteingang ist leer.</p>
                )}
            </nav>
            <div className="min-w-0 p-5 sm:p-7">
                {!selected ? (
                    <div className="flex h-full min-h-48 flex-col items-center justify-center gap-2 text-center text-muted-foreground">
                        <Inbox className="size-8" />
                        <p className="text-sm">Wähle einen Eintrag aus.</p>
                    </div>
                ) : (
                    <>
                        <div className="flex flex-wrap items-start justify-between gap-3">
                            <div>
                                <p className="text-xs font-medium text-muted-foreground">
                                    {kinds[selected.type].label}
                                </p>
                                <h2 className="mt-1 text-xl font-semibold">
                                    {selected.title || 'Nicht mehr verfügbar'}
                                </h2>
                                <p className="mt-1 text-sm text-muted-foreground">
                                    {[selected.actor ? `Von ${selected.actor}` : null, selected.workspace?.name]
                                        .filter(Boolean)
                                        .join(' · ')}
                                </p>
                            </div>
                            <Button
                                variant="ghost"
                                size="icon-sm"
                                aria-label={isProposal ? 'Vorschlag ablehnen' : 'Eintrag entfernen'}
                                title={isProposal ? 'Vorschlag ablehnen' : 'Eintrag entfernen'}
                                onClick={() => removeItem(selected)}
                            >
                                <Trash2 />
                            </Button>
                        </div>
                        {!selected.available ? (
                            <p className="mt-6 text-sm text-muted-foreground">
                                Dieser Inhalt ist nicht mehr verfügbar oder du hast keinen Zugriff mehr.
                            </p>
                        ) : isProposal && selected.workspace ? (
                            <>
                                <p className="mt-5 text-sm text-muted-foreground">
                                    {selected.type === 'mcp_create'
                                        ? 'Dieses Dokument wird erst nach deiner Freigabe angelegt.'
                                        : 'Diese Änderung wird erst nach deiner Freigabe übernommen.'}
                                </p>
                                {selected.proposed_icon && (
                                    <p className="mt-4 flex items-center gap-2 text-sm text-muted-foreground">
                                        <ArticleIcon article={{ icon: selected.proposed_icon, icon_type: 'lucide' }} />
                                        Vorgeschlagenes Dokument-Icon: {selected.proposed_icon}
                                    </p>
                                )}
                                {selected.before && (
                                    <section className="mt-6">
                                        <h3 className="mb-2 text-sm font-medium">Bisheriger Inhalt</h3>
                                        <div className="max-h-80 overflow-auto rounded-md border p-4">
                                            <StaticImageContext.Provider
                                                value={{
                                                    workspace: { slug: selected.workspace.slug },
                                                    article: { id: selected.article_id ?? 0 },
                                                }}
                                            >
                                                <StaticContent value={previewValue(selected.before)} />
                                            </StaticImageContext.Provider>
                                        </div>
                                    </section>
                                )}
                                <section className="mt-6">
                                    <h3 className="mb-2 text-sm font-medium">Vorschlag</h3>
                                    <div className="max-h-[50vh] overflow-auto rounded-md border p-4">
                                        <StaticImageContext.Provider
                                            value={{
                                                workspace: { slug: selected.workspace.slug },
                                                article: { id: selected.article_id ?? 0 },
                                            }}
                                        >
                                            <StaticContent value={previewValue(selected.content)} />
                                        </StaticImageContext.Provider>
                                    </div>
                                </section>
                                {errors.proposal && (
                                    <p role="alert" className="mt-4 text-sm text-destructive">
                                        {errors.proposal}
                                    </p>
                                )}
                                {!selected.can_approve && (
                                    <p className="mt-4 text-sm text-muted-foreground">
                                        Du hast keinen Schreibzugriff mehr.
                                    </p>
                                )}
                                <div className="mt-5 flex flex-wrap gap-2">
                                    <Button
                                        variant="outline"
                                        disabled={!selected.can_approve || approving}
                                        onClick={() => approveItem(selected, false)}
                                    >
                                        <Check /> Freigeben
                                    </Button>
                                    <Button
                                        disabled={!selected.can_approve || approving}
                                        onClick={() => approveItem(selected, true)}
                                    >
                                        <Check /> Freigeben und öffnen
                                    </Button>
                                </div>
                            </>
                        ) : selected.task_id ? (
                            <Button
                                className="mt-6"
                                render={<Link href={tasksPage({ query: { task: selected.task_id } })} />}
                            >
                                Aufgabe öffnen
                            </Button>
                        ) : (
                            selected.workspace && (
                                <div className="mt-6">
                                    {(selected.type === 'article_shared' || selected.type === 'article_reminder') &&
                                    selected.article_id ? (
                                        <Button
                                            render={
                                                <Link
                                                    href={showArticle.url({
                                                        workspace: selected.workspace.slug,
                                                        article: selected.article_id,
                                                    })}
                                                />
                                            }
                                        >
                                            Dokument öffnen
                                        </Button>
                                    ) : (
                                        <Button render={<Link href={showWorkspace.url(selected.workspace.slug)} />}>
                                            Workspace öffnen
                                        </Button>
                                    )}
                                </div>
                            )
                        )}
                    </>
                )}
            </div>
        </section>
    );
}

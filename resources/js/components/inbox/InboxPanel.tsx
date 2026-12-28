import { Link, router, usePage } from '@inertiajs/react';
import { ArrowLeft, Bell, Bot, Check, Ellipsis, Flag, ListChecks, UserRound } from 'lucide-react';
import type { Value } from 'platejs';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StaticImageContext } from '@/components/editor/static/image-base-kit';
import { StaticContent } from '@/components/editor/static/presentation';
import { InboxNotificationPermission } from '@/components/inbox/InboxNotificationPermission';
import ArticleIcon from '@/components/tree/ArticleIcon';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { useConfirmation } from '@/components/ui/confirm-dialog';
import { IllustratedEmptyState } from '@/components/ui/illustrated-empty-state';
import { useMobileSidebar } from '@/components/workspace/useMobileSidebar';
import { useFormatters } from '@/i18n';
import { show as showArticle } from '@/routes/articles';
import { approve, destroy, index, open } from '@/routes/inbox';
import { page as tasksPage } from '@/routes/tasks';
import { show as showWorkspace } from '@/routes/workspaces';
import letter from '../../../images/undraw_confidential-letter_k1ni.svg';
import relaxing from '../../../images/undraw_relaxing-at-home_a1k2.svg';
import { InboxActions } from './InboxActions';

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
    flagged: boolean;
    can_reschedule: boolean;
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

function previewValue(value: Value | null | undefined): Value {
    return value?.length ? value : [{ type: 'p', children: [{ text: '' }] }];
}

export function InboxPanel({ items, selected }: { items: InboxItem[]; selected: InboxItem | null }) {
    const { t: tLib } = useTranslation('library');
    const ask = useConfirmation();

    const mobile = useMobileSidebar();
    const { shortDate, time, dateTime } = useFormatters();
    const today = new Date().toDateString();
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
    async function removeItem(item: InboxItem) {
        if (
            (item.type === 'mcp_create' || item.type === 'mcp_edit') &&
            !(await ask(tLib('rejectConfirm'), tLib('reject')))
        )
            return;
        router.delete(destroy.url({ inboxItem: item.id }), { replace: mobile, preserveScroll: mobile });
    }
    const header = (
        <>
            <h1 className="border-b border-neutral-300 px-4 py-4 text-xl font-semibold md:hidden dark:border-neutral-700">
                {tLib('inbox')}
            </h1>
            <InboxNotificationPermission />
        </>
    );
    if (!items.length && !selected) {
        return (
            <section className="flex min-h-[calc(100svh-3.5rem)] flex-col bg-background">
                {header}
                <div className="my-auto">
                    <IllustratedEmptyState
                        size="large"
                        image={relaxing}
                        width={960}
                        height={509}
                        label={tLib('emptyInbox')}
                    />
                </div>
            </section>
        );
    }
    return (
        <section className="grid min-h-[calc(100svh-3.5rem)] bg-background grid-cols-1 md:grid-cols-[minmax(240px,320px)_minmax(0,1fr)]">
            {/* Keep the list laid out beneath the mobile reader so Inertia can retain its scroll position. */}
            <nav
                aria-label={tLib('inbox')}
                scroll-region={mobile ? '' : undefined}
                className={`min-w-0 border-neutral-300 max-md:col-start-1 max-md:row-start-1 max-md:h-[calc(100dvh-3.5rem)] max-md:overflow-y-auto max-md:pb-[env(safe-area-inset-bottom)] md:border-r dark:border-neutral-700 ${selected ? 'max-md:invisible' : ''}`}
            >
                {header}
                {items.length ? (
                    items.map((item) => {
                        const label = tLib(item.type);
                        const isBot = item.type === 'mcp_create' || item.type === 'mcp_edit';
                        const created = mobile && item.created_at ? new Date(item.created_at) : null;
                        const Icon = isBot
                            ? Bot
                            : mobile && item.type === 'task_reminder'
                              ? ListChecks
                              : mobile && item.type === 'article_reminder'
                                ? Bell
                                : UserRound;
                        const initials = item.actor
                            ?.split(' ')
                            .map((part) => part[0])
                            .slice(0, 2)
                            .join('')
                            .toUpperCase();
                        const openItem = () =>
                            router.post(open.url({ inboxItem: item.id }), mobile ? { open_in_inbox: true } : {}, {
                                preserveScroll: mobile,
                            });
                        const row = (
                            <button
                                key={item.id}
                                type="button"
                                onClick={openItem}
                                aria-current={selected?.id === item.id ? 'true' : undefined}
                                className={`flex w-full items-start gap-3 max-md:py-4 border-b border-neutral-300 px-4 py-3 text-left hover:bg-accent/50 dark:border-neutral-700 ${selected?.id === item.id ? 'bg-accent' : ''}`}
                            >
                                <Avatar size={mobile ? 'lg' : 'default'} aria-hidden="true">
                                    <AvatarFallback>
                                        {isBot || !initials ? <Icon className="size-4 max-md:size-5" /> : initials}
                                    </AvatarFallback>
                                </Avatar>
                                <span className="min-w-0 flex-1">
                                    <span className="flex items-baseline gap-2">
                                        <span
                                            className={`min-w-0 flex-1 truncate text-sm max-md:text-base ${!item.read_at ? 'font-semibold' : 'font-medium'}`}
                                        >
                                            {item.title || tLib('unavailable')}
                                        </span>
                                        {created && (
                                            <time
                                                dateTime={created.toISOString()}
                                                className="shrink-0 text-xs tabular-nums text-muted-foreground"
                                            >
                                                {created.toDateString() === today ? time(created) : shortDate(created)}
                                            </time>
                                        )}
                                    </span>
                                    <span className="mt-1 block truncate text-xs max-md:text-sm text-muted-foreground">
                                        {[label, item.actor, mobile && item.workspace?.name]
                                            .filter(Boolean)
                                            .join(' · ')}
                                    </span>
                                </span>
                                {item.flagged && (
                                    <Flag
                                        aria-label={tLib('flagged')}
                                        className="mt-1 size-4 shrink-0 fill-current text-amber-600 dark:text-amber-400"
                                    />
                                )}
                                {!item.read_at && (
                                    <>
                                        <span
                                            className="mt-1.5 size-2 shrink-0 rounded-full bg-blue-400"
                                            aria-hidden="true"
                                        />
                                        <span className="sr-only">{tLib('unread')}</span>
                                    </>
                                )}
                            </button>
                        );
                        return (
                            <InboxActions key={item.id} item={item} onOpen={openItem} onDelete={() => removeItem(item)}>
                                {row}
                            </InboxActions>
                        );
                    })
                ) : (
                    <p className="p-5 text-sm text-muted-foreground">{tLib('emptyInbox')}</p>
                )}
            </nav>
            <div
                key={selected?.id}
                className={`min-w-0 p-4 md:p-7 max-md:col-start-1 max-md:row-start-1 max-md:h-[calc(100dvh-3.5rem)] max-md:overflow-y-auto max-md:wrap-anywhere max-md:[&_button]:min-h-11 max-md:[&_a]:min-h-11 ${!selected ? 'max-md:hidden' : ''}`}
            >
                {!selected ? (
                    <div className="flex h-full min-h-48 items-center justify-center">
                        <IllustratedEmptyState
                            size="large"
                            image={letter}
                            width={668}
                            height={568}
                            label={tLib('pickItem')}
                        />
                    </div>
                ) : (
                    <>
                        <div className="flex flex-wrap items-start justify-between gap-3 max-md:items-center">
                            <Button
                                variant="ghost"
                                className="-ml-3 h-11 md:hidden"
                                render={<Link href={index.url()} replace preserveState preserveScroll />}
                            >
                                <ArrowLeft /> {tLib('inbox')}
                            </Button>
                            <div className="max-md:order-last max-md:w-full max-md:border-t max-md:border-neutral-300 max-md:pt-4 dark:max-md:border-neutral-700">
                                {mobile && selected.created_at && (
                                    <time
                                        dateTime={selected.created_at}
                                        className="mb-1 block text-xs text-muted-foreground"
                                    >
                                        {dateTime(new Date(selected.created_at))}
                                    </time>
                                )}
                                <p className="text-xs font-medium text-muted-foreground">{tLib(selected.type)}</p>
                                <h2 className="mt-1 text-xl font-semibold">{selected.title || tLib('unavailable')}</h2>
                                <p className="mt-1 text-sm text-muted-foreground">
                                    {[
                                        selected.actor ? tLib('from', { name: selected.actor }) : null,
                                        selected.workspace?.name,
                                    ]
                                        .filter(Boolean)
                                        .join(' · ')}
                                </p>
                            </div>
                            <InboxActions item={selected} onDelete={() => removeItem(selected)}>
                                <Button
                                    variant="ghost"
                                    size="icon-sm"
                                    className="max-md:size-11 max-md:[&_svg]:size-5"
                                    aria-label={tLib('actions')}
                                >
                                    <Ellipsis />
                                </Button>
                            </InboxActions>
                        </div>
                        {!selected.available ? (
                            <p className="mt-6 text-sm text-muted-foreground">{tLib('noAccess')}</p>
                        ) : isProposal && selected.workspace ? (
                            <>
                                <p className="mt-5 text-sm text-muted-foreground">
                                    {selected.type === 'mcp_create' ? tLib('createHint') : tLib('approvalHint')}
                                </p>
                                {selected.proposed_icon && (
                                    <p className="mt-4 flex items-center gap-2 text-sm text-muted-foreground">
                                        <ArticleIcon article={{ icon: selected.proposed_icon, icon_type: 'lucide' }} />
                                        {tLib('proposedIcon')} {selected.proposed_icon}
                                    </p>
                                )}
                                {selected.before && (
                                    <section className="mt-6">
                                        <h3 className="mb-2 text-sm font-medium">{tLib('previous')}</h3>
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
                                    <h3 className="mb-2 text-sm font-medium">{tLib('proposal')}</h3>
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
                                    <p className="mt-4 text-sm text-muted-foreground">{tLib('noWrite')}</p>
                                )}
                                <div className="mt-5 flex flex-wrap gap-2">
                                    <Button
                                        variant="outline"
                                        disabled={!selected.can_approve || approving}
                                        onClick={() => approveItem(selected, false)}
                                    >
                                        <Check /> {tLib('approve')}
                                    </Button>
                                    <Button
                                        disabled={!selected.can_approve || approving}
                                        onClick={() => approveItem(selected, true)}
                                    >
                                        <Check /> {tLib('approveOpen')}
                                    </Button>
                                </div>
                            </>
                        ) : selected.task_id ? (
                            <Button
                                className="mt-6"
                                render={<Link href={tasksPage({ query: { task: selected.task_id } })} />}
                            >
                                {tLib('openTask')}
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
                                            {tLib('openDocument')}
                                        </Button>
                                    ) : (
                                        <Button render={<Link href={showWorkspace.url(selected.workspace.slug)} />}>
                                            {tLib('openWorkspace')}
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

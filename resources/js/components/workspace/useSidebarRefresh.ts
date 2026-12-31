import { router, usePage } from '@inertiajs/react';
import { useEffect, useRef } from 'react';
import { backgroundRefresh } from '@/lib/background-refresh';
import { backgroundSignal } from '@/lib/backgroundSignal';
import { acquireChannel, realtime } from '@/lib/realtime';
import { sidebarAccessChanged, sidebarScheduler } from './sidebarRefresh';
import type { WorkspaceSummary } from './types';

// Navigation can replace the shell. Refresh the restored page, not the outgoing one.
const historyVisits = new WeakSet<object>();
router.on('navigate', ({ detail }) => {
    if (detail.type === 'history') historyVisits.add(detail.page.props);
});

type Snapshot = {
    userId: number;
    props: Record<string, unknown> & { workspaces: WorkspaceSummary[] };
};

export function useSidebarRefresh() {
    const page = usePage<{
        auth: { user: { id: number } | null };
        workspace?: WorkspaceSummary;
        article?: { id: number };
        treeRevision?: string;
    }>();
    const scheduleHistory = useRef<() => void>(() => {});
    const current = useRef(page);
    current.current = page;
    const userId = page.props.auth.user?.id;
    const workspaceId = page.props.workspace?.id;
    const articleId = page.component === 'articles/show' ? page.props.article?.id : undefined;

    useEffect(() => {
        if (!userId) return;
        const controller = new AbortController();
        const { channel, release } = acquireChannel(`App.Models.User.${userId}`);
        const connection = realtime?.connector.pusher.connection;
        let subscribed = false;
        let validated: { page: typeof page; tag: string } | undefined;
        async function refresh() {
            const before = current.current;
            const query = new URLSearchParams();
            if (workspaceId) query.set('workspace', String(workspaceId));
            if (articleId) query.set('article', String(articleId));
            if (before.props.treeRevision) query.set('revision', before.props.treeRevision);
            try {
                const response = await fetch(`/sidebar?${query}`, {
                    signal: backgroundSignal(controller.signal),
                    headers: {
                        Accept: 'application/json',
                        ...(validated?.page === before && before.component !== 'inbox/index'
                            ? { 'If-None-Match': validated.tag }
                            : {}),
                    },
                    cache: 'no-store',
                });
                if (controller.signal.aborted || before !== current.current) return;
                if (
                    [401, 403].includes(response.status) ||
                    (response.status === 404 && response.headers.get('content-type')?.includes('application/json'))
                ) {
                    router.clearHistory();
                    window.location.replace('/workspaces');
                    return;
                }
                if (!response.ok || !response.headers.get('content-type')?.includes('application/json')) return;
                const snapshot: Snapshot = await response.json();
                if (controller.signal.aborted || before !== current.current) return;
                if (snapshot.userId !== userId) {
                    router.clearHistory();
                    window.location.replace('/workspaces');
                    return;
                }
                const props = snapshot.props;
                const tag = response.headers.get('etag');
                if (tag) validated = { page: before, tag };

                const active = props.workspaces.find((w) => w.id === workspaceId);
                if (workspaceId && before.props.workspace?.role && !active) {
                    router.clearHistory();
                    window.location.reload();
                    return;
                }
                const accessChanged = sidebarAccessChanged(before.props, props);
                if (accessChanged || (props.treeRevision && props.treeRevision !== before.props.treeRevision))
                    router.clearHistory();
                if (articleId && accessChanged) {
                    router.reload({
                        ...backgroundRefresh(),
                        only: ['propertyInspector', 'canEditDocument', 'canEditCoverImage'],
                    });
                }
                if (active) props.workspace = { ...before.props.workspace, ...active };
                const existing = new Map(((before.props.workspaces ?? []) as WorkspaceSummary[]).map((w) => [w.id, w]));
                props.workspaces = props.workspaces.map((w) => ({ ...existing.get(w.id), ...w }));
                if (before.component === 'inbox/index') {
                    router.reload({ ...backgroundRefresh(), only: ['items', 'selected'] });
                }
                if (!Object.keys(props).some((key) => JSON.stringify(props[key]) !== JSON.stringify(before.props[key])))
                    return;
                router.replace({
                    preserveState: true,
                    preserveScroll: true,
                    props: (previous) =>
                        controller.signal.aborted || before !== current.current ? previous : { ...previous, ...props },
                });
            } catch (error) {
                if (!controller.signal.aborted && !(error instanceof TypeError)) console.warn(error);
            }
        }
        const scheduler = sidebarScheduler(
            refresh,
            () => !document.hidden,
            () => subscribed && connection?.state === 'connected',
        );
        const change = () => scheduler.schedule(true);
        const visibility = () => scheduler.schedule(!document.hidden);
        const disconnected = () => {
            subscribed = false;
            scheduler.schedule();
        };
        const subscribedHandler = () => {
            subscribed = true;
            scheduler.schedule();
        };
        channel?.listen('SidebarChanged', change);
        channel?.listen('InboxItemCreated', change);
        const subscription = channel?.subscription;
        subscribed = subscription?.subscribed ?? false;
        subscription?.bind('pusher:subscription_succeeded', subscribedHandler);
        subscription?.bind('pusher:subscription_error', disconnected);
        connection?.bind('connected', change);
        connection?.bind('disconnected', disconnected);
        connection?.bind('unavailable', disconnected);
        document.addEventListener('visibilitychange', visibility);
        window.addEventListener('online', change);
        scheduleHistory.current = change;
        const restore = (event: PageTransitionEvent) => {
            if (event.persisted) change();
        };
        window.addEventListener('pageshow', restore);
        scheduler.schedule();
        return () => {
            controller.abort();
            scheduler.stop();
            channel?.stopListening('SidebarChanged', change);
            channel?.stopListening('InboxItemCreated', change);
            subscription?.unbind('pusher:subscription_succeeded', subscribedHandler);
            subscription?.unbind('pusher:subscription_error', disconnected);
            release();
            connection?.unbind('connected', change);
            connection?.unbind('disconnected', disconnected);
            connection?.unbind('unavailable', disconnected);
            document.removeEventListener('visibilitychange', visibility);
            window.removeEventListener('online', change);
            window.removeEventListener('pageshow', restore);
        };
    }, [userId, workspaceId, articleId]);
    useEffect(() => {
        if (historyVisits.delete(page.props)) scheduleHistory.current();
    }, [page.props]);
}

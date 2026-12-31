import { router } from '@inertiajs/react';
import { useEffect, useState } from 'react';
import { backgroundRefresh } from '@/lib/background-refresh';
import { acquireChannel, hasPendingRealtimeWrites, onRealtimeWrite, realtime, socketHeaders } from '@/lib/realtime';

function editing() {
    const active = document.activeElement;
    return (
        active instanceof HTMLInputElement ||
        active instanceof HTMLTextAreaElement ||
        active instanceof HTMLSelectElement ||
        (active instanceof HTMLElement && active.isContentEditable) ||
        document.querySelector('[role="dialog"], [role="alertdialog"], [role="listbox"]') !== null
    );
}

export function useCollectionRealtime(collectionId: number, conflict: boolean) {
    const [disconnected, setDisconnected] = useState(false);

    useEffect(() => {
        if (!realtime) return;
        const name = `collections.${collectionId}`;
        const { channel, release } = acquireChannel(name);
        const connection = realtime.connector.pusher.connection;
        let visits = 0;
        let disposed = false;
        let timer: number | undefined;
        let deadline: number | undefined;
        let cancel: (() => void) | undefined;

        // Both socket events and reconnects request a refresh. Neither proves a conflict.
        function schedule(delay = 300) {
            if (disposed || conflict || timer !== undefined) return;
            timer = window.setTimeout(() => {
                timer = undefined;
                if (visits || hasPendingRealtimeWrites() || editing()) {
                    schedule();
                    return;
                }
                router.reload({
                    ...backgroundRefresh(() => schedule(5000)),
                    only: [
                        'entries',
                        'properties',
                        'formulaProperties',
                        'cardProperties',
                        'view',
                        'boardView',
                        'mapView',
                        'calendarView',
                        'ganttView',
                        'matchingView',
                        'catalogs',
                        'timelineView',
                        'availableViews',
                        'viewNames',
                        'viewIcons',
                    ],
                    showProgress: false,
                    onCancelToken: (token) => {
                        cancel = token.cancel;
                        deadline = window.setTimeout(() => token.cancel(), 15000);
                    },
                    onFinish: () => {
                        window.clearTimeout(deadline);
                        cancel = undefined;
                    },
                });
            }, delay);
        }
        // An edit may start after the request was sent. Never apply that stale response.
        function deferRefresh() {
            if (!cancel) return;
            cancel();
            schedule();
        }
        function onFocus() {
            if (editing()) deferRefresh();
        }
        const stopWrites = onRealtimeWrite(deferRefresh);
        const stopBefore = router.on('before', ({ detail: { visit } }) => {
            if (visit.method !== 'get' && visit.url.origin === window.location.origin) {
                Object.assign(visit.headers, socketHeaders());
                deferRefresh();
            }
        });
        const stopStart = router.on('start', () => {
            visits++;
        });
        const stopFinish = router.on('finish', () => {
            visits = Math.max(0, visits - 1);
        });
        const onConnected = () => {
            setDisconnected(false);
            schedule();
        };
        const onDisconnected = () => setDisconnected(true);
        setDisconnected(connection.state === 'disconnected' || connection.state === 'unavailable');
        document.addEventListener('focusin', onFocus);
        const onUpdated = () => schedule();
        channel?.listen('CollectionUpdated', onUpdated);
        connection.bind('connected', onConnected);
        connection.bind('disconnected', onDisconnected);
        connection.bind('unavailable', onDisconnected);
        return () => {
            disposed = true;
            window.clearTimeout(deadline);
            window.clearTimeout(timer);
            cancel?.();
            stopWrites();
            stopBefore();
            stopStart();
            stopFinish();
            document.removeEventListener('focusin', onFocus);
            channel?.stopListening('CollectionUpdated', onUpdated);
            release();
            connection.unbind('connected', onConnected);
            connection.unbind('disconnected', onDisconnected);
            connection.unbind('unavailable', onDisconnected);
        };
    }, [collectionId, conflict]);

    return disconnected;
}

import { router } from '@inertiajs/react';
import { useEffect, useRef, useState } from 'react';
import { hasPendingRealtimeWrites, isCollectionDirty, realtime } from '@/lib/realtime';

export function useCollectionRealtime(collectionId: number) {
    const [hasRemoteChanges, setHasRemoteChanges] = useState(false);
    const [disconnected, setDisconnected] = useState(false);
    const visiting = useRef(false);

    useEffect(() => {
        if (!realtime) return;
        const name = `collections.${collectionId}`;
        const channel = realtime.private(name);
        const connection = realtime.connector.pusher.connection;
        let disposed = false;
        const onStart = router.on('start', () => {
            visiting.current = true;
        });
        const onFinish = router.on('finish', () => {
            visiting.current = false;
        });
        const refresh = () => {
            if (disposed) return;
            const active = document.activeElement;
            if (
                visiting.current ||
                hasPendingRealtimeWrites() ||
                isCollectionDirty(collectionId) ||
                active instanceof HTMLInputElement ||
                active instanceof HTMLTextAreaElement ||
                (active instanceof HTMLElement && active.isContentEditable) ||
                document.querySelector('[role="dialog"]')
            ) {
                setHasRemoteChanges(true);
                return;
            }
            router.reload({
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
                    'timelineView',
                    'availableViews',
                    'viewNames',
                    'viewIcons',
                ],
                onSuccess: () => setHasRemoteChanges(false),
            });
        };
        const onConnected = () => {
            setDisconnected(false);
            refresh();
        };
        const onDisconnected = () => setDisconnected(true);
        setDisconnected(connection.state === 'disconnected' || connection.state === 'unavailable');
        channel.listen('CollectionUpdated', refresh);
        connection.bind('connected', onConnected);
        connection.bind('disconnected', onDisconnected);
        connection.bind('unavailable', onDisconnected);
        return () => {
            disposed = true;
            onStart();
            onFinish();
            realtime?.leave(name);
            connection.unbind('connected', onConnected);
            connection.unbind('disconnected', onDisconnected);
            connection.unbind('unavailable', onDisconnected);
        };
    }, [collectionId]);

    return { hasRemoteChanges, disconnected };
}

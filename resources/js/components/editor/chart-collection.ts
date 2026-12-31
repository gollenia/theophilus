import { useEffect, useState } from 'react';
import type { CollectionEntry, CollectionProperty } from '@/components/views/table/types';
import { acquireChannel, realtime } from '@/lib/realtime';
import { show } from '@/routes/chart-data';
import { createChartSources } from './chartSource';

export type ChartCollectionData = { properties: CollectionProperty[]; entries: CollectionEntry[] };

const subscribe = createChartSources<ChartCollectionData>();

export function useChartCollection(workspace: string | undefined, collectionId: number | null) {
    const [state, setState] = useState<{ key: string; data: ChartCollectionData | null; error: boolean }>({
        key: '',
        data: null,
        error: false,
    });
    const key = `${workspace ?? ''}:${collectionId ?? ''}`;
    useEffect(() => {
        if (!workspace || !collectionId) return;
        return subscribe(
            key,
            async (signal) => {
                const response = await fetch(show.url({ workspace, collection: collectionId }), {
                    signal,
                    headers: { Accept: 'application/json' },
                });
                if (!response.ok) throw new Error();
                return response.json();
            },
            (refresh) => {
                const { channel, release } = acquireChannel(`collections.${collectionId}`);
                const connection = realtime?.connector.pusher.connection;
                const invalidate = () => refresh(true);
                const focus = () => refresh(false);
                channel?.listen('CollectionUpdated', invalidate);
                connection?.bind('connected', invalidate);
                window.addEventListener('focus', focus);
                return () => {
                    window.removeEventListener('focus', focus);
                    connection?.unbind('connected', invalidate);
                    channel?.stopListening('CollectionUpdated', invalidate);
                    release();
                };
            },
            setState,
        );
    }, [workspace, collectionId, key]);
    return state.key === key ? state : { key, data: null, error: false };
}

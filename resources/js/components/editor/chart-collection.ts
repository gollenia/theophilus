import { useEffect, useState } from 'react';
import type { CollectionEntry, CollectionProperty } from '@/components/views/table/types';
import { realtime } from '@/lib/realtime';
import { show } from '@/routes/chart-data';

export type ChartCollectionData = { properties: CollectionProperty[]; entries: CollectionEntry[] };

export function useChartCollection(workspace: string | undefined, collectionId: number | null) {
    const [state, setState] = useState<{ key: string; data: ChartCollectionData | null; error: boolean }>({
        key: '',
        data: null,
        error: false,
    });
    const key = `${workspace ?? ''}:${collectionId ?? ''}`;
    useEffect(() => {
        if (!workspace || !collectionId) return;
        let disposed = false;
        let requestId = 0;
        const refresh = () => {
            const current = ++requestId;
            fetch(show.url({ workspace, collection: collectionId }), { headers: { Accept: 'application/json' } })
                .then((response) => {
                    if (!response.ok) throw new Error();
                    return response.json();
                })
                .then((data: ChartCollectionData) => {
                    if (!disposed && current === requestId) setState({ key, data, error: false });
                })
                .catch(() => {
                    if (!disposed && current === requestId) setState({ key, data: null, error: true });
                });
        };
        refresh();
        const channel = realtime?.private(`collections.${collectionId}`);
        channel?.listen('CollectionUpdated', refresh);
        window.addEventListener('focus', refresh);
        return () => {
            disposed = true;
            channel?.stopListening('CollectionUpdated', refresh);
            window.removeEventListener('focus', refresh);
        };
    }, [workspace, collectionId, key]);
    return state.key === key ? state : { key, data: null, error: false };
}

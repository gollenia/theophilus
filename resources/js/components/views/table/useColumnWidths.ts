import { useCallback, useEffect, useRef, useState } from 'react';
import { update as updateView } from '@/routes/collections/view';
import { jsonRequest } from './propertyValueApi';

export type TableViewColumns = {
    settings: { title_column_width?: number; title_column_name?: string } | null;
    columns: { property_id: number | null; width: number | null; settings?: { hide_name?: boolean } | null }[];
};

export function useColumnWidths(
    view: TableViewColumns,
    workspace: { slug: string },
    collection: { id: number },
    canEdit: boolean,
    onError: () => void,
) {
    const [widths, setWidths] = useState<Record<string, number>>(() => {
        const initial: Record<string, number> = {};
        if (view.settings?.title_column_width != null) initial.title = view.settings.title_column_width;
        for (const column of view.columns) {
            if (column.property_id !== null && column.width !== null)
                initial[`property-${column.property_id}`] = column.width;
        }
        return initial;
    });
    const pending = useRef(new Map<string, number>());
    const inFlight = useRef(new Set<string>());
    const timers = useRef(new Map<string, number>());
    const url = updateView.url({ workspace, collection });
    const errorHandler = useRef(onError);
    errorHandler.current = onError;

    const flush = useCallback(
        function flush(key: string) {
            if (inFlight.current.has(key)) return;
            const width = pending.current.get(key);
            if (width === undefined) return;
            pending.current.delete(key);
            inFlight.current.add(key);
            const propertyId = key === 'title' ? 0 : Number(key.slice('property-'.length));
            void jsonRequest(url, { column_width: { property_id: propertyId, width } })
                .catch(() => errorHandler.current())
                .finally(() => {
                    inFlight.current.delete(key);
                    if (pending.current.has(key)) flush(key);
                });
        },
        [url],
    );

    useEffect(() => {
        const activeTimers = timers.current;
        const queued = pending.current;
        function flushPending() {
            for (const timer of activeTimers.values()) window.clearTimeout(timer);
            activeTimers.clear();
            for (const key of queued.keys()) flush(key);
        }
        window.addEventListener('pointerup', flushPending);
        return () => {
            window.removeEventListener('pointerup', flushPending);
            flushPending();
        };
    }, [flush]);

    function resize(key: string, value: number): void {
        if (!canEdit || (key !== 'title' && !/^property-\d+$/.test(key))) return;
        const width = Math.max(40, Math.min(4000, Math.round(value)));
        setWidths((previous) => ({ ...previous, [key]: width }));
        pending.current.set(key, width);
        const existing = timers.current.get(key);
        if (existing !== undefined) window.clearTimeout(existing);
        timers.current.set(
            key,
            window.setTimeout(() => {
                timers.current.delete(key);
                flush(key);
            }, 400),
        );
    }

    return { widths, resize };
}

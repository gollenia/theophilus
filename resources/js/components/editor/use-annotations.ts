import { useCallback, useEffect, useRef, useState } from 'react';
import type { Annotation } from '@/components/editor/annotations';
import { csrfHeaders } from '@/components/views/table/propertyValueApi';
import { backgroundSignal } from '@/lib/backgroundSignal';
import { destroy, index, store, update } from '@/routes/articles/annotations';

export function useAnnotations(workspace: { slug: string }, article: { id: number }) {
    const [annotations, setAnnotations] = useState<Annotation[]>([]);
    const items = useRef<Annotation[]>([]);
    const [loadError, setLoadError] = useState(false);
    const [draftBlockId, setDraftBlockId] = useState<string | null>(null);
    const draftBody = useRef('');
    const setDraftBody = useCallback((body: string) => {
        draftBody.current = body;
    }, []);
    const changed = useRef(new Set<number>());
    const pending = useRef(new Map<number, Promise<void>>());
    const articleKey = `${workspace.slug}:${article.id}`;
    const currentKey = useRef(articleKey);
    currentKey.current = articleKey;

    const setItems = useCallback((next: Annotation[]) => {
        items.current = next;
        setAnnotations(next);
    }, []);

    useEffect(() => {
        const controller = new AbortController();
        changed.current = new Set();
        pending.current = new Map();
        setItems([]);
        setDraftBlockId(null);
        setDraftBody('');
        setLoadError(false);
        fetch(index.url({ workspace: workspace.slug, article: article.id }), {
            headers: { Accept: 'application/json' },
            signal: backgroundSignal(controller.signal),
        })
            .then((response) => {
                if (!response.ok) throw new Error();
                return response.json();
            })
            .then((data: Annotation[]) => {
                if (controller.signal.aborted) return;
                setItems([
                    ...data.filter((item) => !changed.current.has(item.id)),
                    ...items.current.filter((item) => changed.current.has(item.id)),
                ]);
            })
            .catch(() => {
                if (!controller.signal.aborted) setLoadError(true);
            });
        return () => controller.abort();
    }, [workspace.slug, article.id, setItems, setDraftBody]);

    async function create(blockId: string, body: string) {
        const response = await fetch(store.url({ workspace, article }), {
            method: 'POST',
            headers: csrfHeaders(),
            body: JSON.stringify({ block_id: blockId, body, annotation_color: 'yellow' }),
        });
        if (!response.ok) throw new Error();
        const item: Annotation = await response.json();
        if (currentKey.current !== articleKey) return;
        changed.current.add(item.id);
        setItems([...items.current, item]);
    }

    async function updateFields(id: number, fields: Partial<Pick<Annotation, 'body' | 'annotation_color'>>) {
        const queue = pending.current;
        const previous = queue.get(id) ?? Promise.resolve();
        const task = previous
            .catch(() => {})
            .then(async () => {
                const item = items.current.find((entry) => entry.id === id);
                if (!item || currentKey.current !== articleKey) throw new Error();
                const response = await fetch(update.url({ workspace, article, comment: id }), {
                    method: 'PATCH',
                    headers: csrfHeaders(),
                    body: JSON.stringify({ body: item.body, annotation_color: item.annotation_color, ...fields }),
                });
                if (!response.ok) throw new Error();
                const updated: Annotation = await response.json();
                if (currentKey.current !== articleKey) return;
                changed.current.add(id);
                setItems(items.current.map((entry) => (entry.id === id ? updated : entry)));
            });
        queue.set(id, task);
        try {
            await task;
        } finally {
            if (queue.get(id) === task) queue.delete(id);
        }
    }

    async function remove(id: number) {
        await pending.current.get(id)?.catch(() => {});
        const response = await fetch(destroy.url({ workspace, article, comment: id }), {
            method: 'DELETE',
            headers: csrfHeaders(),
        });
        if (!response.ok) throw new Error();
        if (currentKey.current !== articleKey) return;
        changed.current.add(id);
        setItems(items.current.filter((entry) => entry.id !== id));
    }

    function startDraft(blockId: string) {
        if (draftBlockId && draftBlockId !== blockId && draftBody.current.trim()) return;
        if (draftBlockId !== blockId) setDraftBody('');
        setDraftBlockId(blockId);
    }

    return {
        annotations,
        loadError,
        create,
        updateFields,
        remove,
        draftBlockId,
        startDraft,
        setDraftBlockId,
        draftBody: draftBody.current,
        hasDraftText: () => !!draftBody.current.trim(),
        setDraftBody,
    };
}

export type AnnotationsState = ReturnType<typeof useAnnotations>;

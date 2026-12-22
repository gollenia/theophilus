import { router } from '@inertiajs/react';
import i18n from 'i18next';
import type { Value } from 'platejs';
import { useCallback, useEffect, useRef, useState } from 'react';

import { request } from '@/lib/json-request';
import { registerUpdateGuard } from '@/lib/update-guards';
import { update } from '@/routes/ideas';

export type Idea = { id: string; title: string; version: number; content: Value };
type Draft = Pick<Idea, 'version' | 'content'>;

function backup(key: string, draft: Draft | null) {
    try {
        if (draft) sessionStorage.setItem(key, JSON.stringify(draft));
        else sessionStorage.removeItem(key);
    } catch {
        /* Saving to the server still works without browser storage. */
    }
}

function restore(key: string): Draft | null {
    try {
        return JSON.parse(sessionStorage.getItem(key) ?? 'null');
    } catch {
        return null;
    }
}

export function useIdeaDraft(idea: Idea, userId: number, onSaved: () => void) {
    const key = `ideas:${userId}:${idea.id}`;
    const [recovered] = useState(() => restore(key));
    const version = useRef(recovered?.version ?? idea.version);
    const dirty = useRef<Value | null>(recovered?.content ?? null);
    const running = useRef<Promise<void> | null>(null);
    const timeout = useRef<number | undefined>(undefined);
    const [title, setTitle] = useState(idea.title);
    const [error, setError] = useState('');
    const [saving, setSaving] = useState(false);

    const save = useCallback(async () => {
        setError('');
        setSaving(true);
        try {
            while (dirty.current) {
                const content = dirty.current;
                const result = await request<Pick<Idea, 'version' | 'title'>>(update(idea.id), {
                    content,
                    version: version.current,
                });
                version.current = result.version;
                setTitle(result.title);
                if (dirty.current === content) dirty.current = null;
                backup(key, dirty.current ? { content: dirty.current, version: version.current } : null);
            }
            onSaved();
        } catch (e) {
            setError(e instanceof Error ? e.message : i18n.t('library:saveError'));
            throw e;
        } finally {
            setSaving(false);
            running.current = null;
        }
    }, [key, idea.id, onSaved]);

    const flush = useCallback(async () => {
        window.clearTimeout(timeout.current);
        if (dirty.current) {
            running.current ??= save();
            await running.current;
        }
        return version.current;
    }, [save]);

    function change(content: Value) {
        dirty.current = content;
        backup(key, { content, version: version.current });
        setSaving(true);
        window.clearTimeout(timeout.current);
        timeout.current = window.setTimeout(() => void flush().catch(() => {}), 500);
    }

    useEffect(() => {
        if (recovered) void flush().catch(() => {});
        const unload = (event: BeforeUnloadEvent) => {
            if (dirty.current) {
                event.preventDefault();
                event.returnValue = true;
            }
        };
        window.addEventListener('beforeunload', unload);
        const guard = registerUpdateGuard(async () => {
            await flush();
            return true;
        });
        const remove = router.on('before', (event) => {
            if (!dirty.current || event.detail.visit.prefetch) return;
            event.preventDefault();
            const visit = event.detail.visit;
            void flush()
                .then(() => router.visit(visit.url, visit))
                .catch(() => {});
        });
        return () => {
            // Browser history navigation can unmount the editor before the debounce fires.
            void flush().catch(() => {});
            window.removeEventListener('beforeunload', unload);
            guard();
            remove();
        };
    }, [recovered, flush]);
    return {
        title,
        error,
        saving,
        flush,
        change,
        content: recovered?.content ?? idea.content,
        discard: () => {
            dirty.current = null;
            backup(key, null);
        },
    };
}

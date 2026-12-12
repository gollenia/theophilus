import { usePage } from '@inertiajs/react';
import type { Value } from 'platejs';
import { useEffect, useRef, useState } from 'react';
import { createDocumentDraftQueue, type DocumentDraft, documentDraftStore } from '@/components/editor/document-drafts';

export function useDocumentDrafts(userCanEdit: boolean, workspaceId: number, articleId: number) {
    const { auth } = usePage<{ auth: { user: { id: number } | null } }>().props;
    const userId = auth.user?.id;
    const [drafts, setDrafts] = useState<DocumentDraft[]>([]);
    const [storageError, setStorageError] = useState(false);
    const [localSaved, setLocalSaved] = useState(false);
    const [loading, setLoading] = useState(userCanEdit);
    const id = useRef<string | null>(null);
    const revision = useRef(0);
    const queue = useRef(createDocumentDraftQueue(documentDraftStore));
    const mounted = useRef(true);

    useEffect(() => {
        mounted.current = true;
        let active = true;
        if (!userCanEdit || !userId) {
            setLoading(false);
            return;
        }
        setLoading(true);
        documentDraftStore
            .list(userId, workspaceId, articleId)
            .then((found) => {
                if (active) setDrafts(found);
            })
            .catch(() => {
                if (active) setStorageError(true);
            })
            .finally(() => {
                if (active) setLoading(false);
            });
        return () => {
            active = false;
            mounted.current = false;
        };
    }, [userCanEdit, userId, workspaceId, articleId]);

    function backup(content: Value, baseVersion: number): number {
        const next = ++revision.current;
        if (!userCanEdit || !userId) return next;
        try {
            id.current ??=
                typeof crypto.randomUUID === 'function'
                    ? crypto.randomUUID()
                    : Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) =>
                          byte.toString(16).padStart(2, '0'),
                      ).join('');
        } catch {
            if (mounted.current) {
                setStorageError(true);
                setLocalSaved(false);
            }
            return next;
        }
        const draft: DocumentDraft = {
            id: id.current,
            userId,
            workspaceId,
            articleId,
            baseVersion,
            revision: next,
            updatedAt: Date.now(),
            content: structuredClone(content),
        };
        if (mounted.current) setLocalSaved(false);
        void queue.current
            .put(draft)
            .then(() => {
                if (mounted.current && revision.current === next) {
                    setStorageError(false);
                    setLocalSaved(true);
                }
            })
            .catch(() => {
                if (mounted.current) {
                    setStorageError(true);
                    setLocalSaved(false);
                }
            });
        return next;
    }
    function confirm(savedRevision: number) {
        if (!id.current) return;
        void queue.current
            .confirm(id.current, savedRevision)
            .then((removed) => {
                if (mounted.current && removed && revision.current === savedRevision) setLocalSaved(false);
            })
            .catch(() => {
                if (mounted.current) setStorageError(true);
            });
    }
    async function discard(draft: DocumentDraft) {
        try {
            const removed = await documentDraftStore.removeIfRevision(draft.id, draft.revision);
            if (removed) setDrafts((current) => current.filter((entry) => entry.id !== draft.id));
            else setDrafts(await documentDraftStore.list(draft.userId, draft.workspaceId, draft.articleId));
        } catch {
            setStorageError(true);
        }
    }
    return { drafts, loading, storageError, localSaved, backup, confirm, discard, revision };
}

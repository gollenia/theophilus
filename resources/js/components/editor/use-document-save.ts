import i18n from 'i18next';
import { KEYS, type Value } from 'platejs';
import type { PlateEditor } from 'platejs/react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { type DocumentSaveIssue, shouldRetryDocumentSave } from '@/components/editor/document-connection';
import {
    canRestoreDocumentDraft,
    type DocumentDraft,
    sameDocumentContent,
    sameStoredDocument,
} from '@/components/editor/document-drafts';
import { guardDocumentNavigation } from '@/components/editor/guard-document-navigation';
import { useDocumentDrafts } from '@/components/editor/use-document-drafts';
import { useConfirmation } from '@/components/ui/confirm-dialog';
import { csrfHeaders } from '@/components/views/table/propertyValueApi';
import type { WorkspaceSummary } from '@/components/workspace/types';
import { backgroundSignal } from '@/lib/backgroundSignal';
import { acquireChannel, realtime } from '@/lib/realtime';
import { registerUpdateGuard } from '@/lib/update-guards';
import { changes, update as updateArticle } from '@/routes/articles';

export function useDocumentSave(
    editor: PlateEditor,
    workspace: WorkspaceSummary,
    article: { id: number },
    initialVersion: number,
    canEdit: boolean,
    onRemoteValue: (value: Value) => void,
    onSavedAt: (updatedAt: string | null) => void,
) {
    const ask = useConfirmation();
    const version = useRef(initialVersion);
    const latest = useRef<Value | null>(null);
    const saving = useRef(false);
    const stopped = useRef(false);
    const conflict = useRef(false);
    const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
    const waiters = useRef<Array<(success: boolean) => void>>([]);
    const [saveIssue, setSaveIssue] = useState<DocumentSaveIssue | null>(null);
    const [saveState, setSaveState] = useState<'saved' | 'saving' | 'error'>('saved');
    const [serverRequestFailed, setServerRequestFailed] = useState(false);
    const [disconnected, setDisconnected] = useState(false);
    const [refreshFailed, setRefreshFailed] = useState(false);
    // Plate may emit several changes as it normalizes a server value.
    const [initialContent] = useState(() => structuredClone(editor.children));
    const applyingRemote = useRef(false);
    const local = useDocumentDrafts(canEdit, workspace.id, article.id, initialContent);
    const { baseline, rememberConfirmed } = local;
    const retrySaveRef = useRef<() => void>(() => {});
    retrySaveRef.current = retrySave;
    const retryPendingSave = useCallback(() => {
        if (shouldRetryDocumentSave(stopped.current, conflict.current, !!latest.current)) retrySaveRef.current();
    }, []);

    const flushPendingRef = useRef<() => Promise<boolean>>(() => Promise.resolve(true));
    flushPendingRef.current = flushPending;
    useEffect(() => registerUpdateGuard(() => flushPendingRef.current()), []);

    useEffect(() => {
        if (!realtime) return;
        let cancelled = false;
        let requestId = 0;
        let controller: AbortController | undefined;
        const channelName = `documents.${article.id}`;
        const { channel, release } = acquireChannel(channelName);

        async function synchronize(remoteChange = false) {
            const currentRequest = ++requestId;
            controller?.abort();
            if (latest.current || saving.current || stopped.current) {
                if (remoteChange || conflict.current) setSaveIssue('remote-change');
                return;
            }
            try {
                controller = new AbortController();
                const response = await fetch(
                    changes.url(
                        { workspace: workspace.slug, article: article.id },
                        { query: { version: version.current } },
                    ),
                    {
                        headers: { Accept: 'application/json' },
                        signal: backgroundSignal(controller.signal),
                    },
                );
                if (!response.ok) throw new Error();
                const page = await response.json();
                if (cancelled || currentRequest !== requestId) return;
                setRefreshFailed(false);
                const document = page.document as {
                    content: Value;
                    content_version: number;
                    updated_at: string | null;
                } | null;
                if (!document || document.content_version <= version.current) return;
                if (latest.current || saving.current || stopped.current) {
                    setSaveIssue('remote-change');
                    return;
                }
                applyingRemote.current = true;
                try {
                    editor.tf.setValue(document.content);
                    rememberConfirmed(structuredClone(editor.children));
                    version.current = document.content_version;
                } finally {
                    applyingRemote.current = false;
                }
                onRemoteValue(document.content);
                onSavedAt(document.updated_at);
                setSaveIssue(null);
            } catch {
                if (!cancelled && currentRequest === requestId) setRefreshFailed(true);
            }
        }

        const onUpdated = () => void synchronize(true);
        channel?.listen('DocumentUpdated', onUpdated);
        const connection = realtime.connector.pusher.connection;
        const onConnected = () => {
            setDisconnected(false);
            if (shouldRetryDocumentSave(stopped.current, conflict.current, !!latest.current)) {
                retrySaveRef.current();
                return;
            }
            void synchronize();
        };
        const onDisconnected = () => {
            setDisconnected(true);
        };
        connection.bind('connected', onConnected);
        connection.bind('unavailable', onDisconnected);
        connection.bind('disconnected', onDisconnected);
        setDisconnected(connection.state === 'unavailable' || connection.state === 'disconnected');
        if (connection.state === 'connected') void synchronize();
        return () => {
            cancelled = true;
            controller?.abort();
            channel?.stopListening('DocumentUpdated', onUpdated);
            release();
            connection.unbind('connected', onConnected);
            connection.unbind('unavailable', onDisconnected);
            connection.unbind('disconnected', onDisconnected);
        };
    }, [article.id, editor, onRemoteValue, onSavedAt, workspace.slug, rememberConfirmed]);

    useEffect(() => {
        const onOnline = () => {
            if (shouldRetryDocumentSave(stopped.current, conflict.current, !!latest.current)) retrySaveRef.current();
        };
        window.addEventListener('online', onOnline);
        return () => window.removeEventListener('online', onOnline);
    }, []);

    useEffect(() => {
        const beforeUnload = (event: BeforeUnloadEvent) => {
            if (latest.current || saving.current) event.preventDefault();
        };
        window.addEventListener('beforeunload', beforeUnload);
        const removeListener = guardDocumentNavigation(
            () => Boolean(latest.current || saving.current),
            () => ask(i18n.t('editor:confirmLeaveUnsaved'), i18n.t('common:leavePage')),
        );
        return () => {
            removeListener();
            window.removeEventListener('beforeunload', beforeUnload);
            if (timer.current) clearTimeout(timer.current);
        };
    }, [ask]);

    async function save(): Promise<void> {
        if (saving.current || stopped.current || !latest.current) return;
        if (editor.api.some({ at: [], match: { type: KEYS.slashInput } })) {
            timer.current = setTimeout(() => void save(), 700);
            return;
        }
        const value = latest.current;
        const submittedRevision = local.revision.current;
        latest.current = null;
        saving.current = true;
        setSaveState('saving');
        setSaveIssue(null);
        try {
            let response: Response;
            try {
                response = await fetch(updateArticle.url({ workspace, article }), {
                    method: 'PATCH',
                    headers: csrfHeaders(),
                    body: JSON.stringify({ content: value, content_version: version.current }),
                });
            } catch (error) {
                setServerRequestFailed(true);
                throw error;
            }
            setServerRequestFailed(false);
            if (response.status === 409) {
                latest.current ??= value;
                stopped.current = true;
                conflict.current = true;
                setSaveState('error');
                setSaveIssue('version-conflict');
                return;
            }
            if (!response.ok) throw new Error();
            const result = await response.json();
            version.current = result.content_version;
            rememberConfirmed(value);
            local.confirm(submittedRevision);
            if (latest.current)
                local.backup(latest.current, version.current, sameDocumentContent(latest.current, value));
            onSavedAt(result.updated_at ?? null);
            setSaveState(latest.current ? 'saving' : 'saved');
            setSaveIssue(null);
        } catch {
            latest.current ??= value;
            stopped.current = true;
            setSaveState('error');
            setSaveIssue('save-failed');
        } finally {
            saving.current = false;
            if (latest.current && !stopped.current) void save();
            else if (!saving.current && (!latest.current || stopped.current)) {
                const pending = waiters.current.splice(0);
                pending.forEach((resolve) => {
                    resolve(!stopped.current && !latest.current);
                });
            }
        }
    }

    function queueValue(value: Value) {
        latest.current = structuredClone(value);
        // Preserve intentional spacing on the server without a recovery prompt.
        // During an in-flight save the server may already have a different base.
        local.backup(
            value,
            version.current,
            !saving.current && !stopped.current && sameDocumentContent(value, baseline.current),
        );
    }

    function scheduleSave(value: Value, force = false): void {
        if (applyingRemote.current) return;
        // An undo while a request is in flight must still be sent after that request.
        if (
            !force &&
            !saving.current &&
            !stopped.current &&
            !waiters.current.length &&
            sameStoredDocument(value, baseline.current)
        ) {
            if (latest.current) {
                if (timer.current) clearTimeout(timer.current);
                latest.current = null;
                local.confirm(local.revision.current);
                setSaveState('saved');
                setSaveIssue(null);
            }
            return;
        }
        queueValue(value);
        setSaveState(stopped.current ? 'error' : 'saving');
        if (!stopped.current) setSaveIssue(null);
        if (timer.current) clearTimeout(timer.current);
        timer.current = setTimeout(() => void save(), 700);
    }

    function retrySave(): void {
        stopped.current = false;
        setSaveState('saving');
        void save();
    }

    function saveNow(value: Value): Promise<boolean> {
        if (stopped.current) return Promise.resolve(false);
        queueValue(value);
        if (timer.current) clearTimeout(timer.current);
        return new Promise((resolve) => {
            waiters.current.push(resolve);
            void save();
        });
    }

    function flushPending(): Promise<boolean> {
        if (!latest.current && !saving.current) return Promise.resolve(true);
        if (stopped.current) return Promise.resolve(false);
        if (timer.current) clearTimeout(timer.current);
        return new Promise((resolve) => {
            waiters.current.push(resolve);
            void save();
        });
    }

    function restoreDraft(draft: DocumentDraft): boolean {
        if (!canRestoreDocumentDraft(draft, version.current, !!latest.current || saving.current || stopped.current))
            return false;
        const value = structuredClone(draft.content);
        scheduleSave(value, true);
        editor.tf.setValue(value);
        onRemoteValue(value);
        return true;
    }

    return {
        saveIssue,
        saveState,
        serverRequestFailed,
        canRetry: stopped.current && !conflict.current,
        scheduleSave,
        retrySave: retryPendingSave,
        disconnected,
        refreshFailed,
        saveNow,
        flushPending,
        drafts: local.drafts,
        draftsLoading: local.loading,
        draftStorageError: local.storageError,
        locallySaved: local.localSaved,
        discardDraft: local.discard,
        restoreDraft,
        currentVersion: version.current,
    };
}

import type { TElement } from 'platejs';
import type { PlateEditor } from 'platejs/react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { store as smoothText } from '@/actions/App/Http/Controllers/Editor/SmoothTextController';
import {
    applySmoothedText,
    collectPlainParagraphs,
    type SmoothedBlock,
    type TextSnapshot,
} from '@/components/editor/text-smoothing';
import { listenForSmoothing, takePendingSmoothing } from '@/components/editor/text-smoothing-navigation';
import { csrfHeaders } from '@/components/views/table/propertyValueApi';
import type { WorkspaceSummary } from '@/components/workspace/types';

export function useTextSmoothing(
    editor: PlateEditor,
    workspace: WorkspaceSummary,
    article: { id: number },
    canEdit: boolean,
) {
    const [smoothingStatus, setSmoothingStatus] = useState('');
    const smoothingRequest = useRef<AbortController | null>(null);
    const smooth = useCallback(
        async (target?: TElement) => {
            if (!canEdit || smoothingRequest.current) return;
            const snapshots = collectPlainParagraphs(editor.children, target);
            if (!snapshots.length) {
                setSmoothingStatus('Keine unformatierten Textabsätze zum Glätten gefunden.');
                return;
            }
            const batches: TextSnapshot[][] = [];
            for (const snapshot of snapshots) {
                const length = Array.from(snapshot.text).length;
                if (length > 10000) {
                    setSmoothingStatus('Ein Absatz ist zu lang zum Glätten. Bitte teile ihn zuerst auf.');
                    return;
                }
                let batch = batches.at(-1);
                if (
                    !batch ||
                    batch.length >= 40 ||
                    batch.reduce((sum, item) => sum + Array.from(item.text).length, 0) + length > 60000
                ) {
                    batch = [];
                    batches.push(batch);
                }
                batch.push(snapshot);
            }
            const controller = new AbortController();
            smoothingRequest.current = controller;
            setSmoothingStatus('Text wird geglättet …');
            try {
                const results: SmoothedBlock[] = [];
                for (const batch of batches) {
                    const response = await fetch(smoothText.url({ workspace, article }), {
                        method: 'POST',
                        headers: csrfHeaders(),
                        signal: controller.signal,
                        body: JSON.stringify({ blocks: batch.map(({ requestId, text }) => ({ id: requestId, text })) }),
                    });
                    const data = await response.json();
                    if (!response.ok) throw new Error(data.message ?? 'Der Text konnte nicht geglättet werden.');
                    results.push(...data.blocks);
                }
                if (controller.signal.aborted) return;
                if (!applySmoothedText(editor, snapshots, results)) {
                    throw new Error('Der Text wurde zwischenzeitlich geändert. Bitte versuche es erneut.');
                }
                setSmoothingStatus('Text geglättet. Mit Strg+Z kannst du die Änderung rückgängig machen.');
                requestAnimationFrame(() => editor.tf.focus());
            } catch (error) {
                if (!controller.signal.aborted)
                    setSmoothingStatus(
                        error instanceof Error ? error.message : 'Der Text konnte nicht geglättet werden.',
                    );
            } finally {
                if (smoothingRequest.current === controller) smoothingRequest.current = null;
            }
        },
        [article, canEdit, editor, workspace],
    );
    useEffect(() => {
        const start = () => {
            if (canEdit && takePendingSmoothing(workspace.slug, article.id)) void smooth();
        };
        const unlisten = listenForSmoothing(start);
        start();
        return unlisten;
    }, [article.id, canEdit, smooth, workspace.slug]);
    // biome-ignore lint/correctness/useExhaustiveDependencies: Cancel requests when the active document changes as well as on unmount.
    useEffect(
        () => () => {
            smoothingRequest.current?.abort();
            smoothingRequest.current = null;
        },
        [article.id, workspace.slug],
    );
    return { smoothingStatus, smooth };
}

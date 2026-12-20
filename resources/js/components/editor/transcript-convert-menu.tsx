import { FileOutput, LoaderCircle } from 'lucide-react';
import type { PlateEditor } from 'platejs/react';
import { useEffect, useRef, useState } from 'react';
import { store } from '@/actions/App/Http/Controllers/Editor/TranscriptBlocksController';
import {
    originalTranscriptBlocks,
    type TranscriptBlock,
    type TranscriptMode,
    toEditorBlocks,
    transcriptTextChunks,
} from '@/components/editor/transcript-blocks';
import { Button } from '@/components/ui/button';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { csrfHeaders } from '@/components/views/table/propertyValueApi';

type Props = {
    editor: PlateEditor;
    workspace: { slug: string };
    article: { id: number };
    blockId: string;
    fileId: number;
    text: string;
    onStatus: (message: string) => void;
};

export function TranscriptConvertMenu({ editor, workspace, article, blockId, fileId, text, onStatus }: Props) {
    const [busy, setBusy] = useState(false);
    const request = useRef<AbortController | null>(null);
    useEffect(
        () => () => {
            request.current?.abort();
        },
        [],
    );

    async function convert(mode: TranscriptMode) {
        if (request.current || !text.trim()) return;
        const controller = new AbortController();
        request.current = controller;
        setBusy(true);
        onStatus(mode === 'unchanged' ? '' : 'Transkript wird verarbeitet …');
        try {
            let blocks = originalTranscriptBlocks(text);
            if (mode !== 'unchanged') {
                let chunks = transcriptTextChunks(text);
                let round = 0;
                do {
                    const processed: TranscriptBlock[] = [];
                    for (const [index, chunk] of chunks.entries()) {
                        onStatus(`Transkript wird verarbeitet … (${index + 1}/${chunks.length})`);
                        const response = await fetch(store.url({ workspace, article }), {
                            method: 'POST',
                            headers: csrfHeaders(),
                            signal: controller.signal,
                            body: JSON.stringify({ text: chunk, mode }),
                        });
                        const data = await response.json();
                        if (!response.ok)
                            throw new Error(data.message ?? 'Das Transkript konnte nicht verarbeitet werden.');
                        if (
                            !Array.isArray(data.blocks) ||
                            data.blocks.length === 0 ||
                            data.blocks.some(
                                (block: TranscriptBlock) =>
                                    !['p', 'h2', 'h3', 'ul'].includes(block.type) || typeof block.text !== 'string',
                            )
                        )
                            throw new Error('Das Ergebnis konnte nicht übernommen werden.');
                        processed.push(...data.blocks);
                    }
                    blocks = processed;
                    if (mode === 'smooth' || chunks.length === 1) break;
                    const intermediate = processed.map((block) => block.text).join('\n\n');
                    const nextChunks = transcriptTextChunks(intermediate);
                    if (nextChunks.length >= chunks.length && ++round >= 3)
                        throw new Error('Das Transkript konnte nicht ausreichend zusammengefasst werden.');
                    chunks = nextChunks;
                } while (chunks.length > 0);
            }
            if (controller.signal.aborted) return;
            const entry = editor.api.node({ at: [], match: { id: blockId } });
            if (
                entry?.[0].type !== 'audio' ||
                Number(entry[0].file_id) !== fileId ||
                (typeof entry[0].transcript === 'string' && entry[0].transcript !== text)
            ) {
                throw new Error('Der Audioblock wurde zwischenzeitlich geändert oder entfernt.');
            }
            const path = [...entry[1]];
            path[path.length - 1]++;
            editor.tf.withNewBatch(() => editor.tf.insertNodes(toEditorBlocks(blocks), { at: path }));
            onStatus('Die Textblöcke wurden unter dem Audioblock eingefügt.');
            requestAnimationFrame(() => editor.tf.focus());
        } catch (error) {
            if (!controller.signal.aborted)
                onStatus(error instanceof Error ? error.message : 'Das Transkript konnte nicht umgewandelt werden.');
        } finally {
            if (request.current === controller) request.current = null;
            if (!controller.signal.aborted) setBusy(false);
        }
    }

    return (
        <DropdownMenu>
            <DropdownMenuTrigger
                render={
                    <Button
                        type="button"
                        size="icon-sm"
                        variant="ghost"
                        className="size-7"
                        disabled={busy}
                        aria-label="Transkript in Blöcke umwandeln"
                        title="In Blöcke umwandeln"
                        onMouseDown={(event) => event.preventDefault()}
                    />
                }
            >
                {busy ? <LoaderCircle className="animate-spin" /> : <FileOutput />}
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
                {(
                    [
                        ['unchanged', 'Unverändert'],
                        ['smooth', 'Geglättet'],
                        ['summary', 'Zusammenfassen'],
                        ['minutes', 'Als Protokoll'],
                    ] as const
                ).map(([mode, label]) => (
                    <DropdownMenuItem key={mode} onClick={() => void convert(mode)}>
                        {label}
                    </DropdownMenuItem>
                ))}
            </DropdownMenuContent>
        </DropdownMenu>
    );
}

import { FontColorPlugin } from '@platejs/basic-styles/react';
import { CommentPlugin } from '@platejs/comment/react';
import { triggerFloatingLink } from '@platejs/link/react';
import type { TElement, Value } from 'platejs';
import { type PlateEditor as EditorInstance, Plate, usePlateEditor } from 'platejs/react';
import { useEffect, useRef, useState } from 'react';
import { BlockComments } from '@/components/editor/block-comments';
import { MediaPicker } from '@/components/media/MediaPicker';
import { BlockReferenceContext, BlockReferenceKit } from '@/components/editor/block-reference';
import { FloatingTextToolbar } from '@/components/editor/floating-text-toolbar';
import { BasicNodesKit } from '@/components/editor/plugins/basic-nodes-kit';
import { ContentBlocksKit } from '@/components/editor/plugins/content-blocks-kit';
import { CodeBlockKit } from '@/components/editor/plugins/code-block-kit';
import { CalloutKit } from '@/components/editor/plugins/callout-kit';
import { ColumnKit } from '@/components/editor/plugins/column-kit';
import { BlockCommentContext, type CommentSummary, DndKit } from '@/components/editor/plugins/dnd-kit';
import { ImageContext, ImageKit } from '@/components/editor/plugins/image-kit';
import { LinkKit } from '@/components/editor/plugins/link-kit';
import { ListKit } from '@/components/editor/plugins/list-kit';
import { SlashKit } from '@/components/editor/plugins/slash-kit';
import { ToggleKit } from '@/components/editor/plugins/toggle-kit';
import { TocKit } from '@/components/editor/plugins/toc-kit';
import { YoutubeKit } from '@/components/editor/plugins/youtube-kit';
import { EquationContext, EquationKit } from '@/components/editor/plugins/equation-kit';
import { ExcalidrawKit } from '@/components/editor/plugins/excalidraw-kit';
import { BibleContext, BibleDialog, BibleKit, type Reference } from '@/components/editor/plugins/bible-kit';
import { useDocumentSave } from '@/components/editor/use-document-save';
import { toggleContentIndent } from '@/components/editor/toggle-structure';
import { useImageUpload } from '@/components/editor/use-image-upload';
import { Editor, EditorContainer } from '@/components/ui/editor';
import { SlashActions } from '@/components/ui/slash-node';
import { TooltipProvider } from '@/components/ui/tooltip';
import type { WorkspaceSummary } from '@/components/workspace/types';
import { WorkspaceSearch } from '@/components/workspace/WorkspaceSearch';
import { show as showArticle } from '@/routes/articles';
import { summary as commentSummary } from '@/routes/articles/comments';

type Document = { content: Value; content_version: number };
type Props = {
    article: { id: number };
    workspace: WorkspaceSummary;
    document: Document | null;
    canEdit: boolean;
    onSelectImage: (editor: EditorInstance, element: TElement) => void;
    onSelectTable: (editor: EditorInstance, element: TElement | null) => void;
    onSelectColumns: (editor: EditorInstance, element: TElement | null) => void;
    onSelectCallout: (editor: EditorInstance, element: TElement | null) => void;
    onSelectEquation: (editor: EditorInstance, element: TElement | null) => void;
    onBlockChange: (block: { type: string; path: number[] } | null) => void;
};

export function PlateEditor({
    article,
    workspace,
    document: initialDocument,
    canEdit,
    onBlockChange,
    onSelectImage,
    onSelectTable,
    onSelectColumns,
    onSelectCallout,
    onSelectEquation,
}: Props) {
    const editor = usePlateEditor({
        plugins: [
            ...BasicNodesKit,
            FontColorPlugin,
            CommentPlugin,
            ...ContentBlocksKit,
            ...CodeBlockKit,
            ...CalloutKit,
            ...ColumnKit,
            ...DndKit,
            ...ImageKit,
            ...ListKit,
            ...ToggleKit,
            ...LinkKit,
            ...SlashKit,
            ...TocKit,
            ...YoutubeKit,
            ...EquationKit,
            ...ExcalidrawKit,
            ...BibleKit,
            ...BlockReferenceKit,
        ],
        value: initialDocument?.content?.length ? initialDocument.content : [{ type: 'p', children: [{ text: '' }] }],
    });
    const [referenceOpen, setReferenceOpen] = useState(false);
    const [mediaOpen, setMediaOpen] = useState(false);
    const [bibleOpen, setBibleOpen] = useState(false);
    const [bibleInitial, setBibleInitial] = useState<Reference | null>(null);
    const [commentBlockId, setCommentBlockId] = useState<string | null>(null);
    const [commentSummaries, setCommentSummaries] = useState<Record<string, CommentSummary>>({});
    const [commentSummaryError, setCommentSummaryError] = useState(false);
    const updatedCommentBlocks = useRef(new Set<string>());
    const savedSelection = useRef(editor.selection);
    const selectedTableId = useRef<unknown>(null);
    const selectedColumnsId = useRef<unknown>(null);
    const selectedCalloutId = useRef<unknown>(null);
    const selectedEquationId = useRef<unknown>(null);
    const imageInput = useRef<HTMLInputElement>(null);
    const { status, canRetry, scheduleSave, retrySave, saveNow } = useDocumentSave(
        editor,
        workspace,
        article,
        initialDocument?.content_version ?? 1,
    );
    const { error: imageError, uploading, uploadImage } = useImageUpload(editor, workspace, article, savedSelection);

    useEffect(() => {
        function scrollToBlock() {
            if (!window.location.hash.startsWith('#block=')) return;
            try {
                const id = decodeURIComponent(window.location.hash.slice(7));
                requestAnimationFrame(() => document.getElementById(`block-${id}`)?.scrollIntoView({ block: 'center' }));
            } catch { /* Invalid fragment. */ }
        }
        scrollToBlock();
        window.addEventListener('hashchange', scrollToBlock);
        return () => window.removeEventListener('hashchange', scrollToBlock);
    }, [article.id]);

    useEffect(() => {
        const controller = new AbortController();
        fetch(commentSummary.url({ workspace, article }), {
            headers: { Accept: 'application/json' },
            signal: controller.signal,
        })
            .then((response) => {
                if (!response.ok) throw new Error();
                return response.json();
            })
            .then((data: { block_id: string; total: number; open_count: number }[]) => {
                setCommentSummaries((current) => ({
                    ...Object.fromEntries(
                        data.map((item) => [
                            item.block_id,
                            { total: Number(item.total), open: Number(item.open_count) },
                        ]),
                    ),
                    ...Object.fromEntries(
                        [...updatedCommentBlocks.current].filter((id) => current[id]).map((id) => [id, current[id]]),
                    ),
                }));
            })
            .catch(() => {
                if (!controller.signal.aborted) setCommentSummaryError(true);
            });
        return () => controller.abort();
    }, [workspace.slug, article.id]);

    return (
        <TooltipProvider>
            <BlockReferenceContext.Provider value={{ workspace, article, saveNow }}>
            <ImageContext.Provider value={{ workspace, article, onSelectImage }}>
              <BibleContext.Provider value={{ edit: (element) => { setBibleInitial(element); setBibleOpen(true); } }}>
              <EquationContext.Provider value={onSelectEquation}>
                <BlockCommentContext.Provider
                    value={{
                        summaries: commentSummaries,
                        copyBlockLink: async (blockId) => {
                            if (!await saveNow(editor.children)) {
                                throw new Error('Der Blocklink konnte nicht kopiert werden, weil das Dokument nicht gespeichert werden konnte.');
                            }
                            const url = new URL(showArticle.url({ workspace, article }), window.location.origin);
                            url.hash = `block=${encodeURIComponent(blockId)}`;
                            try {
                                await navigator.clipboard.writeText(url.href);
                            } catch {
                                throw new Error('Der Blocklink konnte nicht kopiert werden. Bitte gib die Zwischenablage frei.');
                            }
                        },
                        openComments: (blockId) => {
                            if (canEdit) scheduleSave(editor.children);
                            setCommentBlockId(blockId);
                        },
                    }}
                >
                    <SlashActions.Provider
                        value={{
                            openReference: () => {
                                savedSelection.current = editor.selection;
                                setReferenceOpen(true);
                            },
                            openLink: () => triggerFloatingLink(editor, { focused: true }),
                            openImage: () => {
                                savedSelection.current = editor.selection;
                                setMediaOpen(true);
                            },
                            openBible: () => { savedSelection.current = editor.selection; setBibleInitial(null); setBibleOpen(true); },
                        }}
                    >
                        <Plate
                            editor={editor}
                            readOnly={!canEdit}
                            onSelectionChange={() => {
                            const equation = editor.api.above<TElement>({ match: { type: 'equation' } });
                            const equationId = equation?.[0].id ?? null;
                            if (equationId !== selectedEquationId.current) {
                                selectedEquationId.current = equationId;
                                onSelectEquation(editor, equation?.[0] ?? null);
                            }
                            const callout = editor.api.above<TElement>({ match: { type: 'callout' } });
                            const calloutId = callout?.[0].id ?? null;
                            if (calloutId !== selectedCalloutId.current) {
                                selectedCalloutId.current = calloutId;
                                onSelectCallout(editor, callout?.[0] ?? null);
                            }
                            const columns = editor.api.above<TElement>({ match: { type: 'column_group' } });
                            const columnsId = columns?.[0].id ?? null;
                            if (columnsId !== selectedColumnsId.current) {
                                selectedColumnsId.current = columnsId;
                                onSelectColumns(editor, columns?.[0] ?? null);
                            }
                                const table = editor.api.above<TElement>({ match: { type: 'table' } });
                                const tableId = table?.[0].id ?? null;
                                if (tableId !== selectedTableId.current) {
                                    selectedTableId.current = tableId;
                                    onSelectTable(editor, table?.[0] ?? null);
                                }
                                const entry = editor.api.block();
                                onBlockChange(
                                    entry
                                        ? { type: String(entry[0].listStyleType ?? entry[0].type), path: entry[1] }
                                        : null,
                                );
                            }}
                            onValueChange={({ value }) => {
                                if (canEdit) scheduleSave(value);
                            }}
                        >
                            <EditorContainer className="-ml-18 mt-4 !h-auto w-[calc(100%+4.5rem)] overflow-visible">
                                {canEdit && <FloatingTextToolbar />}
                                <Editor
                                    variant="none"
                                    className="min-h-48 pr-1 pl-18 text-base"
                                    placeholder={canEdit ? 'Schreibe etwas oder tippe / für Blöcke …' : ''}
                                />
                            </EditorContainer>
                            {status && (
                                <p className="mt-2 text-xs text-muted-foreground" role="status">
                                    {status}
                                </p>
                            )}
                            {uploading && (
                                <p className="text-sm text-muted-foreground" role="status">
                                    Bild wird hochgeladen …
                                </p>
                            )}
                            {imageError && (
                                <p className="text-sm text-destructive" role="alert">
                                    {imageError}
                                </p>
                            )}
                            {commentSummaryError && (
                                <p role="alert" className="text-sm text-destructive">
                                    Kommentarmarkierungen konnten nicht geladen werden.
                                </p>
                            )}
                            {canRetry && (
                                <button type="button" className="text-sm underline" onClick={retrySave}>
                                    Erneut versuchen
                                </button>
                            )}
                        </Plate>
                        <input
                            ref={imageInput}
                            type="file"
                            accept="image/jpeg,image/png,image/webp"
                            className="sr-only"
                            aria-label="Bilddatei auswählen"
                            onChange={(event) => {
                                const file = event.target.files?.[0];
                                event.target.value = '';
                                if (file) void uploadImage(file);
                            }}
                        />
                        <MediaPicker workspace={workspace} open={mediaOpen} onOpenChange={setMediaOpen} onUpload={() => { setMediaOpen(false); imageInput.current?.click(); }} onSelect={(asset) => {
                            setMediaOpen(false);
                            if (savedSelection.current) editor.tf.select(savedSelection.current);
                            const path = editor.api.block()?.[1];
                            const indent = path ? toggleContentIndent(editor.children, path[0]) : undefined;
                            editor.tf.insertNodes({ type: 'img', asset_id: asset.id, url: '', ...(indent ? { indent } : {}), children: [{ text: '' }] });
                            editor.tf.focus();
                        }} />
                        <WorkspaceSearch
                            workspace={workspace}
                            open={referenceOpen}
                            onOpenChange={setReferenceOpen}
                            onSelect={(result) => {
                                if (savedSelection.current) editor.tf.select(savedSelection.current);
                                editor.tf.insertNodes({
                                    type: 'a',
                                    url: showArticle.url({ workspace, article: result.article_id }),
                                    children: [{ text: result.title }],
                                });
                                editor.tf.focus();
                            }}
                        />
                    </SlashActions.Provider>
                    {commentBlockId && (
                        <BlockComments
                            key={commentBlockId}
                            workspace={workspace}
                            article={article}
                            blockId={commentBlockId}
                            canEdit={canEdit}
                            onClose={() => setCommentBlockId(null)}
                            onSummaryChange={(blockId, summary) => {
                                updatedCommentBlocks.current.add(blockId);
                                setCommentSummaries((current) => ({ ...current, [blockId]: summary }));
                            }}
                        />
                    )}
                </BlockCommentContext.Provider>
              </EquationContext.Provider>
              {bibleOpen && <BibleDialog editor={editor} selection={savedSelection.current} initial={bibleInitial} onClose={() => setBibleOpen(false)} />}
              </BibleContext.Provider>
            </ImageContext.Provider>
            </BlockReferenceContext.Provider>
        </TooltipProvider>
    );
}

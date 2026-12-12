import { FontColorPlugin } from '@platejs/basic-styles/react';
import { CommentPlugin } from '@platejs/comment/react';
import { triggerFloatingLink } from '@platejs/link/react';
import { TogglePlugin } from '@platejs/toggle/react';
import type { TElement, Value } from 'platejs';
import { type PlateEditor as EditorInstance, Plate, usePlateEditor } from 'platejs/react';
import { type Ref, useCallback, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { type DocumentFont, documentFontClasses } from '@/components/article/documentFont';
import { type Annotation, AnnotationDialog } from '@/components/editor/annotations';
import { useAudioRecorder } from '@/components/editor/audio-recorder-provider';
import { AudioSourceDialog } from '@/components/editor/audio-source-dialog';
import type { SelectedBlock } from '@/components/editor/block-inspector';
import { BlockReferenceContext, BlockReferenceKit } from '@/components/editor/block-reference';
import { ChildPagesKit } from '@/components/editor/child-pages';
import { DocumentConnectionNotice } from '@/components/editor/DocumentConnectionNotice';
import { DocumentDraftRecovery } from '@/components/editor/DocumentDraftRecovery';
import { DocumentNavigationContext } from '@/components/editor/document-navigation-context';
import { getDocumentOutline, type OutlineHeading } from '@/components/editor/document-outline';
import { getDocumentStatistics } from '@/components/editor/document-statistics';
import { FloatingTextToolbar } from '@/components/editor/floating-text-toolbar';
import { PdfExport } from '@/components/editor/PdfExport';
import { pdfExportValue } from '@/components/editor/pdf-export-value';
import { AudioBlockContext, AudioBlockKit } from '@/components/editor/plugins/audio-block-kit';
import { BasicNodesKit } from '@/components/editor/plugins/basic-nodes-kit';
import { BibleContext, BibleDialog, BibleKit, type Reference } from '@/components/editor/plugins/bible-kit';
import { BlockPlaceholderKit } from '@/components/editor/plugins/block-placeholder-kit';
import { BlockSelectionKit } from '@/components/editor/plugins/block-selection-kit';
import { CalloutKit } from '@/components/editor/plugins/callout-kit';
import { ChartBlockContext, ChartBlockKit } from '@/components/editor/plugins/chart-block-kit';
import { CodeBlockKit } from '@/components/editor/plugins/code-block-kit';
import { ColumnKit } from '@/components/editor/plugins/column-kit';
import { ContentBlocksKit } from '@/components/editor/plugins/content-blocks-kit';
import { BlockCommentContext, DndKit } from '@/components/editor/plugins/dnd-kit';
import { EquationContext, EquationKit } from '@/components/editor/plugins/equation-kit';
import { ExcalidrawKit } from '@/components/editor/plugins/excalidraw-kit';
import { ExitBreakKit } from '@/components/editor/plugins/exit-break-kit';
import { FileBlockContext, FileBlockKit } from '@/components/editor/plugins/file-block-kit';
import { FootnoteKit } from '@/components/editor/plugins/footnote-kit';
import { ImageContext, ImageKit } from '@/components/editor/plugins/image-kit';
import { LinkKit } from '@/components/editor/plugins/link-kit';
import { ListKit } from '@/components/editor/plugins/list-kit';
import { MermaidContext, MermaidKit } from '@/components/editor/plugins/mermaid-kit';
import { MusicKit } from '@/components/editor/plugins/music-kit';
import { PropertyBlockContext, PropertyBlockKit } from '@/components/editor/plugins/property-block-kit';
import { SlashKit } from '@/components/editor/plugins/slash-kit';
import { TocKit } from '@/components/editor/plugins/toc-kit';
import { ToggleKit } from '@/components/editor/plugins/toggle-kit';
import { YoutubeKit } from '@/components/editor/plugins/youtube-kit';
import { Presentation } from '@/components/editor/static/presentation';
import { ToggleFramesProvider } from '@/components/editor/toggle-frame';
import { enclosingToggleIds, toggleContentIndent } from '@/components/editor/toggle-structure';
import { useDocumentSave } from '@/components/editor/use-document-save';
import { useImageUpload } from '@/components/editor/use-image-upload';
import { useTextSmoothing } from '@/components/editor/use-text-smoothing';
import { FilePicker } from '@/components/files/FilePicker';
import { MediaPicker } from '@/components/media/MediaPicker';
import { Editor, EditorContainer } from '@/components/ui/editor';
import { SlashActions } from '@/components/ui/slash-node';
import { TooltipProvider } from '@/components/ui/tooltip';
import { csrfHeaders } from '@/components/views/table/propertyValueApi';
import type { WorkspaceSummary } from '@/components/workspace/types';
import { WorkspaceSearch } from '@/components/workspace/WorkspaceSearch';
import {
    destroy as annotationsDestroy,
    index as annotationsIndex,
    store as annotationsStore,
    update as annotationsUpdate,
} from '@/routes/articles/annotations';
import { show as showPublicArticle } from '@/routes/public-articles';

type Document = { content: Value; content_version: number };
export type PresentationHandle = {
    openPresentation: () => void;
    exportPdf: () => void;
    navigateToHeading: (heading: OutlineHeading) => void;
};
type Props = {
    article: { id: number; title: string; public_id: string };
    workspace: WorkspaceSummary;
    document: Document | null;
    canEdit: boolean;
    fullWidth: boolean;
    fontFamily: DocumentFont;
    presentationRef: Ref<PresentationHandle>;
    onSelectImage: (editor: EditorInstance, element: TElement) => void;
    onSelectTable: (editor: EditorInstance, element: TElement | null) => void;
    onSelectColumns: (editor: EditorInstance, element: TElement | null) => void;
    onSelectCallout: (editor: EditorInstance, element: TElement | null) => void;
    onSelectEquation: (editor: EditorInstance, element: TElement | null) => void;
    onSelectMermaid: (editor: EditorInstance, element: TElement | null) => void;
    onSelectChart: (editor: EditorInstance, element: TElement | null) => void;
    onSelectPropertyBlock: (editor: EditorInstance, element: TElement | null) => void;
    onBlockChange: (block: SelectedBlock | null) => void;
    onOutlineChange: (headings: OutlineHeading[]) => void;
    onStatisticsChange: (statistics: { wordCount: number; readingMinutes: number }) => void;
    onSavedAt: (updatedAt: string | null) => void;
};

export function PlateEditor({
    article,
    workspace,
    document: initialDocument,
    canEdit,
    fullWidth,
    fontFamily,
    presentationRef,
    onBlockChange,
    onOutlineChange,
    onStatisticsChange,
    onSavedAt,
    onSelectImage,
    onSelectTable,
    onSelectColumns,
    onSelectCallout,
    onSelectEquation,
    onSelectMermaid,
    onSelectChart,
    onSelectPropertyBlock,
}: Props) {
    const editor = usePlateEditor({
        plugins: [
            ...BlockSelectionKit,
            ...BlockPlaceholderKit,
            ...ExitBreakKit,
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
            ...MusicKit,
            ...MermaidKit,
            ...FileBlockKit,
            ...AudioBlockKit,
            ...ChartBlockKit,
            ...PropertyBlockKit,
            ...EquationKit,
            ...ExcalidrawKit,
            ...FootnoteKit,
            ...BibleKit,
            ...BlockReferenceKit,
            ...ChildPagesKit,
        ],
        value: initialDocument?.content?.length ? initialDocument.content : [{ type: 'p', children: [{ text: '' }] }],
    });
    const [referenceOpen, setReferenceOpen] = useState(false);
    const [referenceOpenInModal, setReferenceOpenInModal] = useState(false);
    const [presentationValue, setPresentationValue] = useState<Value | null>(null);
    const [pdfValue, setPdfValue] = useState<Value | null>(null);
    const updatePresentationValue = useCallback(
        (value: Value) => {
            setPresentationValue((current) => (current === null ? null : structuredClone(value)));
            onOutlineChange(getDocumentOutline(value));
            onStatisticsChange(getDocumentStatistics(value));
        },
        [onOutlineChange, onStatisticsChange],
    );
    useEffect(() => {
        onOutlineChange(getDocumentOutline(editor.children));
        onStatisticsChange(getDocumentStatistics(editor.children));
    }, [editor, onOutlineChange, onStatisticsChange]);
    useImperativeHandle(
        presentationRef,
        () => ({
            openPresentation: () => setPresentationValue(structuredClone(editor.children)),
            exportPdf: () => setPdfValue((current) => current ?? pdfExportValue(structuredClone(editor.children))),
            navigateToHeading: (heading) => {
                const entry = heading.id
                    ? editor.api.node<TElement>({ at: [], match: { id: heading.id } })
                    : editor.api.node<TElement>(heading.path);
                if (!entry || !/^h[1-6]$/.test(String(entry[0].type))) return;
                const toggles = enclosingToggleIds(editor.children, entry[1][0]);
                if (toggles.length) editor.getApi(TogglePlugin).toggle.toggleIds(toggles, true);
                requestAnimationFrame(() =>
                    requestAnimationFrame(() => {
                        const current = heading.id
                            ? editor.api.node<TElement>({ at: [], match: { id: heading.id } })
                            : editor.api.node<TElement>(heading.path);
                        if (current)
                            editor.api.toDOMNode(current[0])?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                    }),
                );
            },
        }),
        [editor],
    );
    const [mediaOpen, setMediaOpen] = useState(false);
    const [fileOpen, setFileOpen] = useState(false);
    const [audioOpen, setAudioOpen] = useState(false);
    const [audioInitial, setAudioInitial] = useState<TElement | null>(null);
    const [fileInitial, setFileInitial] = useState<TElement | null>(null);
    const [bibleOpen, setBibleOpen] = useState(false);
    const [bibleMode, setBibleMode] = useState<'reference' | 'text'>('reference');
    const [bibleInitial, setBibleInitial] = useState<Reference | null>(null);
    const [commentBlockId, setCommentBlockId] = useState<string | null>(null);
    const [annotations, setAnnotations] = useState<Annotation[]>([]);
    const [commentSummaryError, setCommentSummaryError] = useState(false);
    const changedAnnotations = useRef(new Set<number>());
    async function changeAnnotation(id: number | null, body: string, color: string) {
        const route =
            id === null
                ? annotationsStore.url({ workspace, article })
                : annotationsUpdate.url({ workspace, article, comment: id });
        const response = await fetch(route, {
            method: id === null ? 'POST' : 'PATCH',
            headers: csrfHeaders(),
            body: JSON.stringify({ block_id: commentBlockId, body, annotation_color: color }),
        });
        if (!response.ok) throw new Error();
        const item: Annotation = await response.json();
        changedAnnotations.current.add(item.id);
        setAnnotations((current) =>
            id === null ? [...current, item] : current.map((entry) => (entry.id === id ? item : entry)),
        );
    }
    async function deleteAnnotation(id: number) {
        const response = await fetch(annotationsDestroy.url({ workspace, article, comment: id }), {
            method: 'DELETE',
            headers: csrfHeaders(),
        });
        if (!response.ok) throw new Error();
        changedAnnotations.current.add(id);
        setAnnotations((current) => current.filter((entry) => entry.id !== id));
    }
    const savedSelection = useRef(editor.selection);
    const { pending: pendingRecording, clearPending: clearRecording } = useAudioRecorder();
    const insertedRecording = useRef<number | null>(null);
    const selectedTableId = useRef<unknown>(null);
    const selectedColumnsId = useRef<unknown>(null);
    const selectedCalloutId = useRef<unknown>(null);
    const selectedEquationId = useRef<unknown>(null);
    const selectedMermaidId = useRef<unknown>(null);
    const selectedChartId = useRef<unknown>(null);
    const selectedPropertyBlockId = useRef<unknown>(null);
    const selectedMarkerBlock = useRef<SelectedBlock | null>(null);
    function reportSelectedBlock(block: SelectedBlock | null) {
        selectedMarkerBlock.current = block;
        onBlockChange(block);
    }
    const imageInput = useRef<HTMLInputElement>(null);
    const {
        status,
        serverRequestFailed,
        canRetry,
        scheduleSave,
        retrySave,
        saveNow,
        flushPending,
        drafts,
        draftsLoading,
        draftStorageError,
        locallySaved,
        discardDraft,
        restoreDraft,
        currentVersion,
    } = useDocumentSave(
        editor,
        workspace,
        article,
        initialDocument?.content_version ?? 1,
        canEdit,
        updatePresentationValue,
        onSavedAt,
    );
    const { smoothingStatus, smooth } = useTextSmoothing(editor, workspace, article, canEdit);
    const { error: imageError, uploading, uploadImage } = useImageUpload(editor, workspace, article, savedSelection);
    useEffect(() => {
        if (
            !pendingRecording ||
            !canEdit ||
            pendingRecording.target.article.id !== article.id ||
            pendingRecording.target.workspace.slug !== workspace.slug ||
            insertedRecording.current === pendingRecording.file.file_id
        )
            return;
        const blockId = pendingRecording.target.blockId;
        const path = blockId ? editor.api.node<TElement>({ at: [], match: { id: blockId } })?.[1] : undefined;
        if (path) editor.tf.setNodes({ ...pendingRecording.file, url: null, transcript: null }, { at: path });
        else
            editor.tf.insertNodes(
                { type: 'audio', ...pendingRecording.file, children: [{ text: '' }] },
                { at: [editor.children.length] },
            );
        scheduleSave(editor.children);
        insertedRecording.current = pendingRecording.file.file_id;
        clearRecording();
    }, [pendingRecording, clearRecording, editor, article.id, workspace.slug, canEdit, scheduleSave]);

    // biome-ignore lint/correctness/useExhaustiveDependencies: Scroll again when navigating to another article with the same fragment.
    useEffect(() => {
        function scrollToBlock() {
            if (!window.location.hash.startsWith('#b=')) return;
            try {
                const id = decodeURIComponent(window.location.hash.slice(3));
                requestAnimationFrame(() =>
                    document.getElementById(`block-${id}`)?.scrollIntoView({ block: 'center' }),
                );
            } catch {
                /* Invalid fragment. */
            }
        }
        scrollToBlock();
        window.addEventListener('hashchange', scrollToBlock);
        return () => window.removeEventListener('hashchange', scrollToBlock);
    }, [article.id]);

    useEffect(() => {
        const controller = new AbortController();
        fetch(annotationsIndex.url({ workspace: workspace.slug, article: article.id }), {
            headers: { Accept: 'application/json' },
            signal: controller.signal,
        })
            .then((response) => {
                if (!response.ok) throw new Error();
                return response.json();
            })
            .then((data: Annotation[]) =>
                setAnnotations((current) => [
                    ...data.filter((item) => !changedAnnotations.current.has(item.id)),
                    ...current.filter((item) => changedAnnotations.current.has(item.id)),
                ]),
            )
            .catch(() => {
                if (!controller.signal.aborted) setCommentSummaryError(true);
            });
        return () => controller.abort();
    }, [workspace.slug, article.id]);

    return (
        <TooltipProvider>
            <DocumentNavigationContext.Provider value={flushPending}>
                <BlockReferenceContext.Provider
                    value={{
                        selectBlock: (element) => {
                            const path = editor.api.findPath(element);
                            if (path) reportSelectedBlock({ editor, element, path, type: 'block_embed' });
                        },
                    }}
                >
                    <ImageContext.Provider value={{ workspace, article, onSelectImage }}>
                        <BibleContext.Provider
                            value={{
                                edit: (element) => {
                                    setBibleInitial(element);
                                    setBibleMode(element.type === 'bible_text' ? 'text' : 'reference');
                                    setBibleOpen(true);
                                },
                            }}
                        >
                            <EquationContext.Provider value={onSelectEquation}>
                                <BlockCommentContext.Provider
                                    value={{
                                        annotations,
                                        selectMarkerBlock: (element) => {
                                            const path = editor.api.findPath(element);
                                            if (path)
                                                reportSelectedBlock({
                                                    editor,
                                                    element,
                                                    path,
                                                    type: String(element.listStyleType ?? element.type),
                                                });
                                        },
                                        smoothBlock: (element) => {
                                            void smooth(element);
                                        },
                                        fullWidth,
                                        canEdit,
                                        saveAnnotation: changeAnnotation,
                                        deleteAnnotation,
                                        copyBlockLink: async (blockId) => {
                                            if (!(await saveNow(editor.children))) {
                                                throw new Error(
                                                    'Der Blocklink konnte nicht kopiert werden, weil das Dokument nicht gespeichert werden konnte.',
                                                );
                                            }
                                            const url = new URL(
                                                showPublicArticle.url(article.public_id),
                                                window.location.origin,
                                            );
                                            url.hash = `b=${encodeURIComponent(blockId)}`;
                                            try {
                                                await navigator.clipboard.writeText(url.href);
                                            } catch {
                                                throw new Error(
                                                    'Der Blocklink konnte nicht kopiert werden. Bitte gib die Zwischenablage frei.',
                                                );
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
                                                setReferenceOpenInModal(false);
                                                setReferenceOpen(true);
                                            },
                                            openLink: () => triggerFloatingLink(editor, { focused: true }),
                                            openImage: () => {
                                                savedSelection.current = editor.selection;
                                                setMediaOpen(true);
                                            },
                                            openFile: () => {
                                                savedSelection.current = editor.selection;
                                                setFileInitial(null);
                                                setFileOpen(true);
                                            },
                                            openAudio: () => {
                                                savedSelection.current = editor.selection;
                                                setAudioInitial(null);
                                                setAudioOpen(true);
                                            },
                                            openBible: (mode) => {
                                                savedSelection.current = editor.selection;
                                                setBibleInitial(null);
                                                setBibleMode(mode);
                                                setBibleOpen(true);
                                            },
                                        }}
                                    >
                                        <DocumentConnectionNotice
                                            serverRequestFailed={serverRequestFailed}
                                            canEdit={canEdit}
                                            locallySaved={locallySaved}
                                            storageError={draftStorageError}
                                            canRetry={canRetry}
                                            retry={retrySave}
                                        />
                                        {canEdit && draftsLoading && (
                                            <p className="text-xs text-muted-foreground" role="status">
                                                Lokale Entwürfe werden geprüft …
                                            </p>
                                        )}
                                        {canEdit && (
                                            <DocumentDraftRecovery
                                                drafts={drafts}
                                                currentVersion={currentVersion}
                                                restore={restoreDraft}
                                                discard={discardDraft}
                                            />
                                        )}
                                        <Plate
                                            editor={editor}
                                            readOnly={!canEdit || draftsLoading}
                                            onSelectionChange={() => {
                                                const mermaid = editor.api.above<TElement>({
                                                    match: { type: 'mermaid' },
                                                });
                                                const mermaidId = mermaid?.[0].id ?? null;
                                                const editingInInspector = document.activeElement?.closest(
                                                    '[aria-label="Inspector"], [data-slot="dialog-content"]',
                                                );
                                                const chart = editor.api.above<TElement>({ match: { type: 'chart' } });
                                                const chartId = chart?.[0].id ?? null;
                                                const propertyBlock = editor.api.above<TElement>({
                                                    match: { type: 'property_block' },
                                                });
                                                const propertyBlockId = propertyBlock?.[0].id ?? null;
                                                if (
                                                    !editingInInspector &&
                                                    propertyBlockId !== selectedPropertyBlockId.current
                                                ) {
                                                    selectedPropertyBlockId.current = propertyBlockId;
                                                    onSelectPropertyBlock(editor, propertyBlock?.[0] ?? null);
                                                }
                                                if (!editingInInspector && chartId !== selectedChartId.current) {
                                                    selectedChartId.current = chartId;
                                                    onSelectChart(editor, chart?.[0] ?? null);
                                                }
                                                if (!editingInInspector && mermaidId !== selectedMermaidId.current) {
                                                    selectedMermaidId.current = mermaidId;
                                                    onSelectMermaid(editor, mermaid?.[0] ?? null);
                                                }
                                                const equation = editor.api.above<TElement>({
                                                    match: { type: 'equation' },
                                                });
                                                const equationId = equation?.[0].id ?? null;
                                                if (equationId !== selectedEquationId.current) {
                                                    selectedEquationId.current = equationId;
                                                    onSelectEquation(editor, equation?.[0] ?? null);
                                                }
                                                const callout = editor.api.above<TElement>({
                                                    match: { type: 'callout' },
                                                });
                                                const calloutId = callout?.[0].id ?? null;
                                                if (calloutId !== selectedCalloutId.current) {
                                                    selectedCalloutId.current = calloutId;
                                                    onSelectCallout(editor, callout?.[0] ?? null);
                                                }
                                                const columns = editor.api.above<TElement>({
                                                    match: { type: 'column_group' },
                                                });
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
                                                if (!editingInInspector) {
                                                    const entry = editor.api.block();
                                                    const path = entry?.[1] ?? null;
                                                    const root = entry?.[0] ?? null;
                                                    reportSelectedBlock(
                                                        root && path
                                                            ? {
                                                                  editor,
                                                                  element: root,
                                                                  path,
                                                                  type: String(root.listStyleType ?? root.type),
                                                              }
                                                            : null,
                                                    );
                                                }
                                            }}
                                            onValueChange={({ value }) => {
                                                const selected = selectedMarkerBlock.current;
                                                if (selected && typeof selected.element.id === 'string') {
                                                    const current = editor.api.node<TElement>({
                                                        at: [],
                                                        match: { id: selected.element.id },
                                                    });
                                                    if (
                                                        current &&
                                                        JSON.stringify(current[0].blockMarker) !==
                                                            JSON.stringify(selected.element.blockMarker)
                                                    ) {
                                                        reportSelectedBlock({
                                                            ...selected,
                                                            element: current[0],
                                                            path: current[1],
                                                        });
                                                    }
                                                }
                                                updatePresentationValue(value);
                                                if (canEdit) scheduleSave(value);
                                            }}
                                        >
                                            <MermaidContext.Provider value={onSelectMermaid}>
                                                <ChartBlockContext.Provider value={onSelectChart}>
                                                    <PropertyBlockContext.Provider value={onSelectPropertyBlock}>
                                                        <FileBlockContext.Provider
                                                            value={(element) => {
                                                                setFileInitial(element);
                                                                setFileOpen(true);
                                                            }}
                                                        >
                                                            <AudioBlockContext.Provider
                                                                value={(element) => {
                                                                    setAudioInitial(element);
                                                                    setAudioOpen(true);
                                                                }}
                                                            >
                                                                <ToggleFramesProvider>
                                                                    <EditorContainer className="-ml-18 mt-4 !h-auto w-[calc(100%+4.5rem)] overflow-visible">
                                                                        {canEdit && <FloatingTextToolbar />}
                                                                        <Editor
                                                                            variant="none"
                                                                            className={`min-h-48 overflow-visible pr-1 pl-18 text-base ${documentFontClasses[fontFamily]}`}
                                                                        />
                                                                    </EditorContainer>
                                                                </ToggleFramesProvider>
                                                            </AudioBlockContext.Provider>
                                                        </FileBlockContext.Provider>
                                                    </PropertyBlockContext.Provider>
                                                </ChartBlockContext.Provider>
                                            </MermaidContext.Provider>
                                            {smoothingStatus && (
                                                <p className="mt-2 text-xs text-muted-foreground" role="status">
                                                    {smoothingStatus}
                                                </p>
                                            )}
                                            {draftStorageError && (
                                                <p className="mt-2 text-xs text-destructive" role="alert">
                                                    Die lokale Sicherung ist nicht verfügbar. Ungespeicherte Änderungen
                                                    können beim Schließen verloren gehen.
                                                </p>
                                            )}
                                            {locallySaved && status !== 'Gespeichert' && (
                                                <p className="mt-2 text-xs text-muted-foreground" role="status">
                                                    Änderungen sind lokal in diesem Browser gesichert.
                                                </p>
                                            )}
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
                                                    Randnotizen konnten nicht geladen werden.
                                                </p>
                                            )}
                                            {canRetry && !serverRequestFailed && (
                                                <button type="button" className="text-sm underline" onClick={retrySave}>
                                                    Erneut versuchen
                                                </button>
                                            )}
                                        </Plate>
                                        {presentationValue && (
                                            <Presentation
                                                value={presentationValue}
                                                fontFamily={fontFamily}
                                                title={article.title}
                                                workspace={workspace}
                                                article={article}
                                                annotations={annotations}
                                                onClose={() => setPresentationValue(null)}
                                            />
                                        )}
                                        {pdfValue && (
                                            <PdfExport
                                                value={pdfValue}
                                                fontFamily={fontFamily}
                                                article={article}
                                                workspace={workspace}
                                                onFinish={() => setPdfValue(null)}
                                            />
                                        )}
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
                                        <MediaPicker
                                            workspace={workspace}
                                            open={mediaOpen}
                                            onOpenChange={setMediaOpen}
                                            onUpload={() => {
                                                setMediaOpen(false);
                                                imageInput.current?.click();
                                            }}
                                            onSelect={(asset) => {
                                                setMediaOpen(false);
                                                if (savedSelection.current) editor.tf.select(savedSelection.current);
                                                const path = editor.api.block()?.[1];
                                                const indent = path
                                                    ? toggleContentIndent(editor.children, path[0])
                                                    : undefined;
                                                editor.tf.insertNodes({
                                                    type: 'img',
                                                    asset_id: asset.id,
                                                    url: '',
                                                    ...(indent ? { indent } : {}),
                                                    children: [{ text: '' }],
                                                });
                                                editor.tf.focus();
                                            }}
                                        />
                                        <AudioSourceDialog
                                            workspace={workspace}
                                            target={{
                                                workspace,
                                                article,
                                                blockId:
                                                    typeof audioInitial?.id === 'string' ? audioInitial.id : undefined,
                                            }}
                                            open={audioOpen}
                                            onOpenChange={setAudioOpen}
                                            onSelect={(source) => {
                                                setAudioOpen(false);
                                                if (audioInitial) {
                                                    const path =
                                                        editor.api.findPath(audioInitial) ??
                                                        (typeof audioInitial.id === 'string'
                                                            ? editor.api.node<TElement>({
                                                                  at: [],
                                                                  match: { id: audioInitial.id },
                                                              })?.[1]
                                                            : undefined);
                                                    if (path)
                                                        editor.tf.setNodes(
                                                            {
                                                                file_id: source.file_id ?? null,
                                                                url: null,
                                                                transcript: null,
                                                                name: source.name,
                                                                size: source.size ?? null,
                                                            },
                                                            { at: path },
                                                        );
                                                } else {
                                                    if (savedSelection.current)
                                                        editor.tf.select(savedSelection.current);
                                                    const path = editor.api.block()?.[1];
                                                    const indent = path
                                                        ? toggleContentIndent(editor.children, path[0])
                                                        : undefined;
                                                    editor.tf.insertNodes({
                                                        type: 'audio',
                                                        ...source,
                                                        ...(indent ? { indent } : {}),
                                                        children: [{ text: '' }],
                                                    });
                                                }
                                                editor.tf.focus();
                                            }}
                                        />
                                        <FilePicker
                                            workspace={workspace}
                                            open={fileOpen}
                                            onOpenChange={setFileOpen}
                                            onSelect={(file) => {
                                                setFileOpen(false);
                                                if (fileInitial) {
                                                    const path =
                                                        editor.api.findPath(fileInitial) ??
                                                        (typeof fileInitial.id === 'string'
                                                            ? editor.api.node<TElement>({
                                                                  at: [],
                                                                  match: { id: fileInitial.id },
                                                              })?.[1]
                                                            : undefined);
                                                    if (path)
                                                        editor.tf.setNodes(
                                                            {
                                                                file_id: file.id,
                                                                name: file.original_name,
                                                                size: file.size,
                                                            },
                                                            { at: path },
                                                        );
                                                } else {
                                                    if (savedSelection.current)
                                                        editor.tf.select(savedSelection.current);
                                                    const path = editor.api.block()?.[1];
                                                    const indent = path
                                                        ? toggleContentIndent(editor.children, path[0])
                                                        : undefined;
                                                    editor.tf.insertNodes({
                                                        type: 'file',
                                                        file_id: file.id,
                                                        name: file.original_name,
                                                        size: file.size,
                                                        ...(indent ? { indent } : {}),
                                                        children: [{ text: '' }],
                                                    });
                                                }
                                                editor.tf.focus();
                                            }}
                                        />
                                        <WorkspaceSearch
                                            workspace={workspace}
                                            open={referenceOpen}
                                            onOpenChange={setReferenceOpen}
                                            openInModal={referenceOpenInModal}
                                            onOpenInModalChange={setReferenceOpenInModal}
                                            onSelect={(result) => {
                                                if (savedSelection.current) editor.tf.select(savedSelection.current);
                                                editor.tf.insertNodes({
                                                    type: 'a',
                                                    url: showPublicArticle.url(result.public_id),
                                                    openInModal: referenceOpenInModal,
                                                    children: [{ text: result.title }],
                                                });
                                                editor.tf.focus();
                                            }}
                                        />
                                    </SlashActions.Provider>
                                    {commentBlockId && (
                                        <AnnotationDialog
                                            key={commentBlockId}
                                            annotations={annotations.filter((item) => item.block_id === commentBlockId)}
                                            canEdit={canEdit}
                                            onClose={() => setCommentBlockId(null)}
                                            onSave={changeAnnotation}
                                            onDelete={deleteAnnotation}
                                        />
                                    )}
                                </BlockCommentContext.Provider>
                            </EquationContext.Provider>
                            {bibleOpen && (
                                <BibleDialog
                                    editor={editor}
                                    selection={savedSelection.current}
                                    initial={bibleInitial}
                                    mode={bibleMode}
                                    onClose={() => setBibleOpen(false)}
                                />
                            )}
                        </BibleContext.Provider>
                    </ImageContext.Provider>
                </BlockReferenceContext.Provider>
            </DocumentNavigationContext.Provider>
        </TooltipProvider>
    );
}

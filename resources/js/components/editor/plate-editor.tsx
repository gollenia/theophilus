import { FontColorPlugin } from '@platejs/basic-styles/react';
import { CommentPlugin } from '@platejs/comment/react';
import { triggerFloatingLink } from '@platejs/link/react';
import { TogglePlugin } from '@platejs/toggle/react';
import type { TElement, Value } from 'platejs';
import { type PlateEditor as EditorInstance, Plate, usePlateEditor } from 'platejs/react';
import { type Ref, useCallback, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { type DocumentFont, documentFontClasses } from '@/components/article/documentFont';
import { useAudioRecorder } from '@/components/editor/audio-recorder-provider';
import { AudioSourceDialog } from '@/components/editor/audio-source-dialog';
import type { SelectedBlock } from '@/components/editor/block-inspector';
import { BlockReferenceContext, BlockReferenceKit } from '@/components/editor/block-reference';
import { ChildPagesKit } from '@/components/editor/child-pages';
import { DocumentDraftRecovery } from '@/components/editor/DocumentDraftRecovery';
import { DocumentSaveFeedback } from '@/components/editor/DocumentSaveFeedback';
import type { DocumentSaveIndicatorProps } from '@/components/editor/DocumentSaveIndicator';
import { DocumentNavigationContext } from '@/components/editor/document-navigation-context';
import { getDocumentOutline, type OutlineHeading } from '@/components/editor/document-outline';
import { getDocumentStatistics } from '@/components/editor/document-statistics';
import { EditorToolbar } from '@/components/editor/editor-toolbar';
import { insertInternalLink } from '@/components/editor/insert-internal-link';
import { insertParagraphAfterTitle } from '@/components/editor/insert-paragraph-after-title';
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
import { InteractiveKit } from '@/components/editor/plugins/interactive-kit';
import { LinkKit } from '@/components/editor/plugins/link-kit';
import { ListKit } from '@/components/editor/plugins/list-kit';
import { MermaidContext, MermaidKit } from '@/components/editor/plugins/mermaid-kit';
import { MusicKit } from '@/components/editor/plugins/music-kit';
import { PropertyBlockContext, PropertyBlockKit } from '@/components/editor/plugins/property-block-kit';
import { SlashKit } from '@/components/editor/plugins/slash-kit';
import { TocKit } from '@/components/editor/plugins/toc-kit';
import { ToggleKit } from '@/components/editor/plugins/toggle-kit';
import { YoutubeKit } from '@/components/editor/plugins/youtube-kit';
import { SlashActions } from '@/components/editor/slash-actions-context';
import { Presentation } from '@/components/editor/static/presentation';
import { ToggleFramesProvider } from '@/components/editor/toggle-frame';
import { enclosingToggleIds, toggleContentIndent } from '@/components/editor/toggle-structure';
import type { AnnotationsState } from '@/components/editor/use-annotations';
import { useDocumentSave } from '@/components/editor/use-document-save';
import { useImageUpload } from '@/components/editor/use-image-upload';
import { useTextSmoothing } from '@/components/editor/use-text-smoothing';
import { FilePicker } from '@/components/files/FilePicker';
import { MediaPicker } from '@/components/media/MediaPicker';
import {
    LinkedTagPlugin,
    SelectionTagButton,
    TagActions,
    TagLabelPlugin,
    useEditorTags,
} from '@/components/tags/EditorTags';
import { Editor, EditorContainer } from '@/components/ui/editor';
import { TooltipProvider } from '@/components/ui/tooltip';
import type { WorkspaceSummary } from '@/components/workspace/types';
import { WorkspaceSearch } from '@/components/workspace/WorkspaceSearch';
import { show as showPublicArticle } from '@/routes/public-articles';
import { BlockSettingsContext } from './block-settings-context';
import { ListProjectDialog } from './list-project-dialog';
import { ProjectBlockKit } from './project-block';

type Document = { content: Value; content_version: number };
export type PresentationHandle = {
    insertParagraphAfterTitle: () => void;
    openPresentation: () => void;
    exportPdf: () => void;
    navigateToHeading: (heading: OutlineHeading) => void;
    applyTemplate: (value: Value, signal?: AbortSignal, expectedContent?: string) => Promise<void>;
    contentSnapshot: () => string;
};
type Props = {
    annotations: AnnotationsState;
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
    onOpenBlockSettings: (block: SelectedBlock) => void;
    onOutlineChange: (headings: OutlineHeading[]) => void;
    onStatisticsChange: (statistics: { wordCount: number; readingMinutes: number }) => void;
    onSavedAt: (updatedAt: string | null) => void;
    onSaveStateChange: (indicator: DocumentSaveIndicatorProps) => void;
};

export function PlateEditor({
    annotations: annotationState,
    article,
    workspace,
    document: initialDocument,
    canEdit,
    fullWidth,
    fontFamily,
    presentationRef,
    onBlockChange,
    onOpenBlockSettings,
    onOutlineChange,
    onStatisticsChange,
    onSavedAt,
    onSaveStateChange,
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
            TagLabelPlugin,
            LinkedTagPlugin,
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
            ...InteractiveKit,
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
            ...ProjectBlockKit,
        ],
        value: initialDocument?.content?.length ? initialDocument.content : [{ type: 'p', children: [{ text: '' }] }],
    });
    const [projectSource, setProjectSource] = useState<TElement | null>(null);
    const [referenceOpen, setReferenceOpen] = useState(false);
    const [referenceOpenInModal, setReferenceOpenInModal] = useState(false);
    const [referenceForSelection, setReferenceForSelection] = useState(false);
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
    const applyTemplateRef = useRef<(value: Value, signal?: AbortSignal, expectedContent?: string) => Promise<void>>(
        async () => {
            throw new Error('Der Editor ist noch nicht bereit.');
        },
    );
    const insertParagraphAfterTitleRef = useRef<() => void>(() => {});
    useImperativeHandle(
        presentationRef,
        () => ({
            insertParagraphAfterTitle: () => insertParagraphAfterTitleRef.current(),
            applyTemplate: (value, signal, expectedContent) => applyTemplateRef.current(value, signal, expectedContent),
            contentSnapshot: () => JSON.stringify(editor.children),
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
    const [bibleInitial, setBibleInitial] = useState<Reference | null>(null);
    const {
        annotations,
        loadError: commentSummaryError,
        create: createAnnotation,
        updateFields,
        startDraft,
        remove: deleteAnnotation,
        draftBlockId,
        setDraftBlockId,
        draftBody,
        hasDraftText,
        setDraftBody,
    } = annotationState;
    const [wideViewport, setWideViewport] = useState(
        () => typeof window !== 'undefined' && window.matchMedia('(min-width: 1280px)').matches,
    );
    useEffect(() => {
        const media = window.matchMedia('(min-width: 1280px)');
        const update = () => setWideViewport(media.matches);
        media.addEventListener('change', update);
        return () => media.removeEventListener('change', update);
    }, []);
    async function changeAnnotation(id: number, body: string) {
        await updateFields(id, { body });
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
        saveState,
        serverRequestFailed,
        disconnected,
        refreshFailed,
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
    const tagUI = useEditorTags(editor, article.id, flushPending, currentVersion, canEdit);
    insertParagraphAfterTitleRef.current = () => {
        if (!canEdit || draftsLoading) return;
        insertParagraphAfterTitle(editor);
        requestAnimationFrame(() => editor.tf.focus());
    };
    applyTemplateRef.current = async (value, signal, expectedContent) => {
        if (!canEdit || draftsLoading) throw new Error('Der Editor ist noch nicht bereit.');
        const previous = JSON.stringify(editor.children);
        if (expectedContent !== undefined && expectedContent !== previous)
            throw new Error('Das Dokument wurde inzwischen geändert. Bitte versuche es erneut.');
        if (!(await flushPending())) throw new Error('Das Dokument konnte noch nicht gespeichert werden.');
        if (signal?.aborted) throw new DOMException('Abgebrochen', 'AbortError');
        if (previous !== JSON.stringify(editor.children))
            throw new Error('Das Dokument wurde inzwischen geändert. Bitte versuche es erneut.');
        const content = structuredClone(value);
        editor.tf.setValue(content);
        updatePresentationValue(content);
        scheduleSave(content);
    };
    useEffect(() => {
        onSaveStateChange({
            state: saveState,
            serverRequestFailed,
            disconnected,
            refreshFailed,
            canEdit,
            locallySaved,
            storageError: draftStorageError,
            retry: canRetry ? retrySave : undefined,
        });
    }, [
        onSaveStateChange,
        saveState,
        serverRequestFailed,
        disconnected,
        refreshFailed,
        canEdit,
        locallySaved,
        draftStorageError,
        canRetry,
        retrySave,
    ]);
    const { smoothingStatus, smooth } = useTextSmoothing(editor, workspace, article, canEdit);
    const { error: imageError, uploading, uploadImage } = useImageUpload(editor, workspace, article, savedSelection);
    useEffect(() => {
        if (
            !pendingRecording ||
            'ideaId' in pendingRecording.target ||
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
                const params = new URLSearchParams(window.location.hash.slice(1));
                const id = params.get('b');
                if (!id || (params.has('text') && !tagUI.linksReady)) return;
                requestAnimationFrame(() => {
                    const block = document.querySelector<HTMLElement>(`[data-tag-block="${CSS.escape(id)}"]`);
                    const text = params.get('text');
                    const label = params.get('label');
                    const hit = text
                        ? block?.querySelector(`[data-tag-text="${CSS.escape(text)}"]`)
                        : label !== null
                          ? block?.querySelectorAll('[data-tag-label]')[Number(label)]
                          : null;
                    (hit ?? document.getElementById(`block-${id}`) ?? block)?.scrollIntoView({ block: 'center' });
                    hit?.animate(
                        [{ backgroundColor: 'rgba(250, 204, 21, .5)' }, { backgroundColor: 'transparent' }],
                        1800,
                    );
                });
            } catch {
                /* Invalid fragment. */
            }
        }
        scrollToBlock();
        window.addEventListener('hashchange', scrollToBlock);
        return () => window.removeEventListener('hashchange', scrollToBlock);
    }, [article.id, tagUI.linksReady]);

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
                                    setBibleOpen(true);
                                },
                                select: (element) => {
                                    const path = editor.api.findPath(element);
                                    if (path) reportSelectedBlock({ editor, element, path, type: 'bible_reference' });
                                },
                            }}
                        >
                            <EquationContext.Provider value={onSelectEquation}>
                                <BlockCommentContext.Provider
                                    value={{
                                        annotations,
                                        draftBlockId,
                                        draftBody,
                                        hasDraftText,
                                        setDraftBody,
                                        showInline: !fullWidth && wideViewport,
                                        cancelDraft: () => {
                                            setDraftBody('');
                                            setDraftBlockId(null);
                                        },
                                        createAnnotation: async (blockId, body) => {
                                            await createAnnotation(blockId, body);
                                            setDraftBlockId((current) => (current === blockId ? null : current));
                                            setDraftBody('');
                                        },
                                        convertList: canEdit ? setProjectSource : undefined,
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
                                        addAnnotation: (blockId) => {
                                            if (canEdit) scheduleSave(editor.children, true);
                                            startDraft(blockId);
                                        },
                                    }}
                                >
                                    <SlashActions.Provider
                                        value={{
                                            canSearchPages: true,
                                            openTag: tagUI.canWrite ? tagUI.label : undefined,
                                            openReference: (linkSelection = false) => {
                                                savedSelection.current = editor.selection;
                                                setReferenceForSelection(linkSelection);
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
                                            openBible: () => {
                                                savedSelection.current = editor.selection;
                                                setBibleInitial(null);
                                                setBibleOpen(true);
                                            },
                                        }}
                                    >
                                        <DocumentSaveFeedback
                                            status={status}
                                            storageError={draftStorageError}
                                            serverRequestFailed={serverRequestFailed}
                                            canRetry={canRetry}
                                            retry={retrySave}
                                        />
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
                                                    '[aria-label="Inspector"], [data-slot="dialog-content"], [data-annotation]',
                                                );
                                                const chart = editor.api.above<TElement>({
                                                    match: { type: 'chart' },
                                                });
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
                                                const table = editor.api.above<TElement>({
                                                    match: { type: 'table' },
                                                });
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
                                                                <TagActions.Provider value={tagUI.actions}>
                                                                    <ToggleFramesProvider>
                                                                        {tagUI.selector}
                                                                        {tagUI.orphan && (
                                                                            <div className="rounded border p-2 text-sm">
                                                                                Neue Stelle für „{tagUI.orphan.excerpt}“
                                                                                markieren und das Tag-Symbol wählen.
                                                                            </div>
                                                                        )}
                                                                        {!canEdit && (
                                                                            <div className="sticky top-12 z-30 w-fit bg-background">
                                                                                <SelectionTagButton reader />
                                                                            </div>
                                                                        )}
                                                                        <EditorContainer className="-ml-18 mt-4 !h-auto w-[calc(100%+4.5rem)] overflow-visible">
                                                                            {canEdit && !draftsLoading && (
                                                                                <EditorToolbar />
                                                                            )}
                                                                            <BlockSettingsContext.Provider
                                                                                value={(element) => {
                                                                                    const path =
                                                                                        editor.api.findPath(element);
                                                                                    if (path)
                                                                                        onOpenBlockSettings({
                                                                                            editor,
                                                                                            element,
                                                                                            path,
                                                                                            type: element.type,
                                                                                        });
                                                                                }}
                                                                            >
                                                                                <Editor
                                                                                    decorate={tagUI.decorate}
                                                                                    onKeyDown={
                                                                                        canEdit && !draftsLoading
                                                                                            ? tagUI.onKeyDown
                                                                                            : undefined
                                                                                    }
                                                                                    variant="none"
                                                                                    className={`min-h-48 overflow-visible pr-1 pl-18 text-base ${documentFontClasses[fontFamily]}`}
                                                                                />
                                                                            </BlockSettingsContext.Provider>
                                                                        </EditorContainer>
                                                                    </ToggleFramesProvider>
                                                                </TagActions.Provider>
                                                            </AudioBlockContext.Provider>
                                                        </FileBlockContext.Provider>
                                                    </PropertyBlockContext.Provider>
                                                </ChartBlockContext.Provider>
                                            </MermaidContext.Provider>
                                            {canEdit && projectSource && (
                                                <ListProjectDialog
                                                    editor={editor}
                                                    element={projectSource}
                                                    workspace={workspace}
                                                    pageTitle={article.title}
                                                    close={() => setProjectSource(null)}
                                                />
                                            )}
                                            {smoothingStatus && (
                                                <p className="mt-2 text-xs text-muted-foreground" role="status">
                                                    {smoothingStatus}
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
                                            onOpenInModalChange={
                                                referenceForSelection ? undefined : setReferenceOpenInModal
                                            }
                                            onSelect={(result) => {
                                                if (savedSelection.current) editor.tf.select(savedSelection.current);
                                                const url = showPublicArticle.url(result.public_id);
                                                if (referenceForSelection) {
                                                    const fragment = result.block_id
                                                        ? `#b=${encodeURIComponent(result.block_id)}`
                                                        : '';
                                                    insertInternalLink(editor, `${url}${fragment}`, result.title);
                                                } else {
                                                    editor.tf.insertNodes({
                                                        type: 'a',
                                                        url,
                                                        openInModal: referenceOpenInModal,
                                                        children: [{ text: result.title }],
                                                    });
                                                }
                                                editor.tf.focus();
                                            }}
                                        />
                                    </SlashActions.Provider>
                                </BlockCommentContext.Provider>
                            </EquationContext.Provider>
                            {bibleOpen && (
                                <BibleDialog
                                    editor={editor}
                                    selection={savedSelection.current}
                                    initial={bibleInitial}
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

import { Head, router } from '@inertiajs/react';
import i18n from 'i18next';
import { RangeApi, type TElement, type Value } from 'platejs';
import type { PlateEditor as EditorInstance } from 'platejs/react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ArticleCoverImage } from '@/components/article/ArticleCoverImage';
import { ArticleInspector } from '@/components/article/ArticleInspector';
import { ArticleTitleEditor } from '@/components/article/ArticleTitleEditor';
import { type DocumentFont, documentFontClasses } from '@/components/article/documentFont';
import { useArticleLayout } from '@/components/article/useArticleLayout';
import { useDocumentFavicon } from '@/components/article/useDocumentFavicon';
import { useCachedCatalogs } from '@/components/catalogs/useCatalogIndex';
import type { BibleInsertion } from '@/components/editor/bible-inspector';
import type { SelectedBlock } from '@/components/editor/block-inspector';
import { DocumentSaveIndicator, type DocumentSaveIndicatorProps } from '@/components/editor/DocumentSaveIndicator';
import { getDocumentOutline, type OutlineHeading } from '@/components/editor/document-outline';
import { getDocumentStatistics } from '@/components/editor/document-statistics';
import { PlateEditor, type PresentationHandle } from '@/components/editor/plate-editor';
import { ProjectBlocksProvider } from '@/components/editor/project-block-data';
import { PropertyBlockDataContext, type TemplateProperty } from '@/components/editor/property-block';
import { SourceEditor } from '@/components/editor/SourceEditor';
import { getSourceEditor, type SourceBlock, type SourceDefinition } from '@/components/editor/source-registry';
import { useAnnotations } from '@/components/editor/use-annotations';
import { IconSelector } from '@/components/iconSelector/IconSelector';
import ArticleIcon from '@/components/tree/ArticleIcon';
import { TreeNodeDialogs } from '@/components/tree/TreeNodeDialogs';
import { toast } from '@/components/ui/sonner';
import { articleRepeaterSave } from '@/components/views/table/propertyValueApi';

import type { CollectionEntry, CollectionProperty } from '@/components/views/table/types';
import { isWorkspaceShortcut } from '@/components/workspace/shortcuts';
import { useFavorite } from '@/components/workspace/useFavorite';
import { type ArticleTreeItem, WorkspaceShell, type WorkspaceSummary } from '@/components/workspace/WorkspaceShell';
import { print as printArticle } from '@/routes/articles';
import { show as showArticleIcon } from '@/routes/articles/icon';
import { show as showPublicArticle } from '@/routes/public-articles';

interface Article {
    id: number;
    public_id: string;
    title: string;
    summary?: string | null;
    icon?: string | null;
    icon_type?: string | null;
    icon_color?: string | null;
    collection_id?: number | null;
    cover_image_path?: string | null;
    cover_media_id?: number | null;
    cover_focus_x?: number | null;
    cover_focus_y?: number | null;
    updated_at?: string | null;
    created_at?: string | null;
    is_template?: boolean;
    template_collection_id?: number | null;
    mcp_created?: boolean;
}

interface ArticleShowProps {
    workspace: WorkspaceSummary;
    workspaces: WorkspaceSummary[];
    articles: ArticleTreeItem[];
    article: Article;
    canEditCoverImage: boolean;
    canEditDocument: boolean;
    document: {
        content: Value;
        content_version: number;
        updated_at?: string | null;
        full_width: boolean;
        cover_original_size: boolean;
        header_layout: 'standard' | 'cover';
        font_family: DocumentFont;
    } | null;
    templateBinding?: { collections: { id: number; name: string }[]; properties: TemplateProperty[] } | null;
    propertyInspector: {
        shared?: boolean;
        showProperties?: boolean;
        sharedTags?: string[];
        collection: { id: number; name: string };
        entry: CollectionEntry;
        catalogs?: import('@/components/catalogs/catalog').Catalogs;
        properties: CollectionProperty[];
        canEdit: boolean;
    } | null;
}

export default function ArticleShow(props: ArticleShowProps) {
    return (
        <ProjectBlocksProvider>
            <ArticleContent {...props} />
        </ProjectBlocksProvider>
    );
}

function ArticleContent({
    article,
    articles,
    workspace,
    workspaces,
    canEditCoverImage,
    canEditDocument,
    document,
    propertyInspector,
    templateBinding,
}: ArticleShowProps) {
    const catalogs = useCachedCatalogs(propertyInspector?.catalogs);
    const { t: tEditor } = useTranslation('editor');

    useDocumentFavicon(article, showArticleIcon.url({ workspace, article }));
    const annotations = useAnnotations(workspace, article);
    const { toggleFavorite } = useFavorite(workspace, article, () => toast.error(tEditor('couldNotUpdatePinnedItems')));
    const [presentationTitle, setPresentationTitle] = useState(article.title);
    const [renaming, setRenaming] = useState(false);
    useEffect(() => {
        setRenaming(false);
    }, [article.id]);
    const layout = useArticleLayout(workspace, article, document);
    const { fullWidth, headerLayout, fontFamily } = layout;
    const [selectedImage, setSelectedImage] = useState<{ editor: EditorInstance; element: TElement } | null>(null);
    const [selectedTable, setSelectedTable] = useState<{ editor: EditorInstance; element: TElement } | null>(null);
    const [selectedColumns, setSelectedColumns] = useState<{ editor: EditorInstance; element: TElement } | null>(null);
    const [selectedCallout, setSelectedCallout] = useState<{ editor: EditorInstance; element: TElement } | null>(null);
    const [selectedSource, setSelectedSource] = useState<(SourceBlock & { definition: SourceDefinition }) | null>(null);
    const [sourceSettings, setSourceSettings] = useState<SourceBlock | null>(null);
    const [selectedChart, setSelectedChart] = useState<{ editor: EditorInstance; element: TElement } | null>(null);
    const [selectedPropertyBlock, setSelectedPropertyBlock] = useState<{
        editor: EditorInstance;
        element: TElement;
    } | null>(null);
    const [inspectorTab, setInspectorTab] = useState('document');
    const [inspectorOpenRequest, setInspectorOpenRequest] = useState(0);
    const [reminderRequest, setReminderRequest] = useState(0);
    const reminderTarget = useRef<number | null>(null);
    const focusReminder = useCallback(
        (input: HTMLButtonElement) => {
            if (reminderTarget.current !== article.id) return;
            reminderTarget.current = null;
            input.focus();
            input.scrollIntoView({ block: 'center' });
        },
        [article.id],
    );
    const presentationRef = useRef<PresentationHandle>(null);
    const [statistics, setStatistics] = useState(() => ({
        articleId: article.id,
        ...getDocumentStatistics(document?.content ?? []),
    }));
    const [savedAt, setSavedAt] = useState(() => ({ articleId: article.id, value: document?.updated_at ?? null }));
    const [saveIndicator, setSaveIndicator] = useState<{ articleId: number; props: DocumentSaveIndicatorProps } | null>(
        null,
    );
    const updateSaveIndicator = useCallback(
        (props: DocumentSaveIndicatorProps) => setSaveIndicator({ articleId: article.id, props }),
        [article.id],
    );
    const updateStatistics = useCallback(
        (value: { wordCount: number; readingMinutes: number }) => {
            setStatistics((current) =>
                current.articleId === article.id && current.wordCount === value.wordCount
                    ? current
                    : { articleId: article.id, ...value },
            );
        },
        [article.id],
    );
    const updateSavedAt = useCallback(
        (value: string | null) => setSavedAt({ articleId: article.id, value }),
        [article.id],
    );
    const documentUpdatedAt = savedAt.articleId === article.id ? savedAt.value : document?.updated_at;
    const updatedAt = [article.updated_at, documentUpdatedAt]
        .filter((value): value is string => !!value)
        .sort()
        .at(-1);
    const [outline, setOutline] = useState(() => ({
        articleId: article.id,
        headings: getDocumentOutline(document?.content ?? []),
    }));
    const updateOutline = useCallback(
        (headings: OutlineHeading[]) => {
            setOutline((current) =>
                current.articleId === article.id && JSON.stringify(current.headings) === JSON.stringify(headings)
                    ? current
                    : { articleId: article.id, headings },
            );
        },
        [article.id],
    );
    const [bibleInsertion, setBibleInsertion] = useState<BibleInsertion | null>(null);
    const [block, setBlock] = useState<SelectedBlock | null>(null);
    useEffect(() => {
        setBibleInsertion(null);
        setBlock(null);
        setSelectedImage(null);
        setSelectedTable(null);
        setSelectedColumns(null);
        setSelectedCallout(null);
        setSelectedSource(null);
        setSourceSettings(null);
        setSelectedChart(null);
        setSelectedPropertyBlock(null);
    }, [article.id]);
    useEffect(() => {
        if (!article.public_id || !/^\/workspaces\/[^/]+\/articles\/\d+\/?$/.test(window.location.pathname)) return;
        router.replace({
            url: `${showPublicArticle.url(article.public_id)}${window.location.search}${window.location.hash}`,
            preserveScroll: true,
            preserveState: true,
        });
    }, [article.public_id]);
    useEffect(() => {
        function togglePin(event: KeyboardEvent) {
            if (!isWorkspaceShortcut(event, 'f')) return;
            if (event.target instanceof Element && event.target.closest('[role="dialog"], [role="alertdialog"]'))
                return;
            event.preventDefault();
            toggleFavorite();
        }
        window.addEventListener('keydown', togglePin);
        return () => window.removeEventListener('keydown', togglePin);
    }, [toggleFavorite]);
    useEffect(() => {
        function renameArticle(event: KeyboardEvent) {
            if (!canEditDocument || !isWorkspaceShortcut(event, 'u')) return;
            if (event.target instanceof Element && event.target.closest('[role="dialog"], [role="alertdialog"]'))
                return;
            event.preventDefault();
            setRenaming(true);
        }
        window.addEventListener('keydown', renameArticle);
        return () => window.removeEventListener('keydown', renameArticle);
    }, [canEditDocument]);
    useEffect(() => {
        function openPresentation(event: KeyboardEvent) {
            if (!isWorkspaceShortcut(event, 'v')) return;
            if (event.target instanceof Element && event.target.closest('[role="dialog"], [role="alertdialog"]'))
                return;
            if (!presentationRef.current) return;
            event.preventDefault();
            presentationRef.current.openPresentation();
        }
        window.addEventListener('keydown', openPresentation);
        return () => window.removeEventListener('keydown', openPresentation);
    }, []);
    useEffect(() => {
        function openPrintPreview(event: KeyboardEvent) {
            if (
                event.defaultPrevented ||
                event.altKey ||
                event.shiftKey ||
                !(event.ctrlKey || event.metaKey) ||
                event.key.toLowerCase() !== 'p'
            )
                return;
            event.preventDefault();
            const returnTo = window.location.pathname + window.location.search + window.location.hash;
            router.visit(
                printArticle.url(
                    { workspace: workspace.slug, article: article.id },
                    { query: { return_to: returnTo } },
                ),
            );
        }
        window.addEventListener('keydown', openPrintPreview, true);
        return () => window.removeEventListener('keydown', openPrintPreview, true);
    }, [workspace.slug, article.id]);
    useEffect(() => {
        setPresentationTitle(article.title);
    }, [article.id, article.title, document?.full_width, document?.header_layout]);

    return (
        <PropertyBlockDataContext.Provider
            value={
                templateBinding && article.template_collection_id
                    ? { template: true, properties: templateBinding.properties }
                    : propertyInspector
                      ? {
                            saveRows:
                                canEditDocument && propertyInspector.canEdit
                                    ? articleRepeaterSave({ workspace, collection: propertyInspector.collection })
                                    : undefined,
                            properties: propertyInspector.properties,
                            catalogs,
                            shared: propertyInspector.shared,
                            showProperties: propertyInspector.showProperties,
                            sharedTags: propertyInspector.sharedTags,
                            workspace: propertyInspector.shared ? undefined : workspace.slug,
                            projectSource: propertyInspector.shared
                                ? undefined
                                : { workspace, collectionId: propertyInspector.collection.id },
                            entry: {
                                ...propertyInspector.entry,
                                document_statistics:
                                    statistics.articleId === article.id
                                        ? statistics
                                        : getDocumentStatistics(document?.content ?? []),
                                document: { content: document?.content ?? [], updated_at: documentUpdatedAt ?? null },
                            },
                        }
                      : null
            }
        >
            <Head title={article.title} />
            <TreeNodeDialogs
                node={{ id: article.id, resource_id: article.id, type: 'article', title: article.title, children: [] }}
                isTemplate={article.is_template}
                workspace={workspace}
                renaming={renaming}
                deleting={false}
                onRenameOpenChange={setRenaming}
                onDeleteOpenChange={() => {}}
            />

            <WorkspaceShell
                bottomPanel={
                    canEditDocument && selectedSource ? (
                        <SourceEditor
                            onSourceChange={setSourceSettings}
                            source={selectedSource}
                            onClose={() => setSelectedSource(null)}
                        />
                    ) : null
                }
                mcpCreated={article.mcp_created === true}
                statusIndicator={
                    saveIndicator?.articleId === article.id ? (
                        <DocumentSaveIndicator {...saveIndicator.props} />
                    ) : undefined
                }
                collectionNavigation={propertyInspector?.shared ? null : (propertyInspector?.collection ?? null)}
                inspector={
                    <ArticleInspector
                        insertion={canEditDocument ? bibleInsertion : null}
                        onFinishInsertion={(next) => {
                            setBibleInsertion(null);
                            if (next) setBlock(next);
                        }}
                        tab={inspectorTab}
                        onTabChange={setInspectorTab}
                        document={{
                            templateCollections: templateBinding?.collections,
                            reminderRequest,
                            focusReminder,
                            article,
                            workspace,
                            canEditDocument,
                            canEditCoverImage,
                            statistics:
                                statistics.articleId === article.id
                                    ? statistics
                                    : getDocumentStatistics(document?.content ?? []),
                            updatedAt,
                            headings:
                                outline.articleId === article.id
                                    ? outline.headings
                                    : getDocumentOutline(document?.content ?? []),
                            onNavigateHeading: (heading) => presentationRef.current?.navigateToHeading(heading),
                            getTemplateSnapshot: () => {
                                if (!presentationRef.current) throw new Error(i18n.t('editor:editorNotReady'));
                                return presentationRef.current.contentSnapshot();
                            },
                            onApplyTemplate: async (value, signal, snapshot) => {
                                if (!presentationRef.current) throw new Error(i18n.t('editor:editorNotReady'));
                                await presentationRef.current.applyTemplate(value, signal, snapshot);
                            },
                            ...layout,
                        }}
                        block={{
                            block,
                            image: selectedImage,
                            table: selectedTable,
                            columns: selectedColumns,
                            callout: selectedCallout,
                            sourceSettings,
                            chart: selectedChart,
                            propertyBlock: selectedPropertyBlock,
                            workspace,
                            article,
                            canEdit: canEditDocument && !(selectedPropertyBlock && propertyInspector?.shared),
                            onImageChange: setSelectedImage,
                            onTableChange: setSelectedTable,
                            onColumnsChange: setSelectedColumns,
                            onCalloutChange: setSelectedCallout,
                            onSourceSettingsChange: setSourceSettings,
                            onChartChange: setSelectedChart,
                            onPropertyBlockChange: setSelectedPropertyBlock,
                        }}
                        onBlockChange={setBlock}
                        annotations={annotations}
                        properties={
                            propertyInspector && (!propertyInspector.shared || propertyInspector.showProperties)
                                ? {
                                      ...propertyInspector,
                                      catalogs,
                                      entry: {
                                          ...propertyInspector.entry,
                                          document_statistics:
                                              statistics.articleId === article.id
                                                  ? statistics
                                                  : getDocumentStatistics(document?.content ?? []),
                                          document: {
                                              content: document?.content ?? [],
                                              updated_at: documentUpdatedAt ?? null,
                                          },
                                      },
                                  }
                                : null
                        }
                    />
                }
                inspectorOpenRequest={inspectorOpenRequest}
                onSetReminder={
                    article.is_template || article.collection_id != null
                        ? undefined
                        : () => {
                              reminderTarget.current = article.id;
                              setReminderRequest((value) => value + 1);
                              setInspectorTab('document');
                              setInspectorOpenRequest((value) => value + 1);
                          }
                }
                onCopyPageLink={async () => {
                    try {
                        await navigator.clipboard.writeText(
                            new URL(showPublicArticle.url(article.public_id), location.origin).href,
                        );
                        toast.success(tEditor('pageLinkCopied'));
                    } catch {
                        toast.error(tEditor('couldNotCopyThePageLink'));
                    }
                }}
                onOpenPresentation={() => presentationRef.current?.openPresentation()}
                onExportPdf={() => presentationRef.current?.exportPdf()}
                activeCollectionId={article.collection_id ?? undefined}
                activeArticleId={article.id}
                activeArticleTitle={presentationTitle}
                articles={articles}
                workspace={workspace}
                workspaces={workspaces}
            >
                {headerLayout === 'cover' && (
                    <ArticleCoverImage
                        originalSize={layout.coverOriginalSize}
                        article={article}
                        workspace={workspace}
                        variant="cover"
                    >
                        <div className="flex items-center gap-3 px-6 pt-20 pb-5 sm:px-10">
                            {canEditDocument ? (
                                <IconSelector article={article} workspace={workspace} cover />
                            ) : (
                                <ArticleIcon
                                    article={article}
                                    className="size-12 shrink-0 text-white"
                                    uploadUrl={showArticleIcon.url({ workspace, article })}
                                />
                            )}
                            <ArticleTitleEditor
                                key={article.id}
                                article={article}
                                workspace={workspace}
                                className={`min-w-0 break-words text-white ${documentFontClasses[fontFamily]}`}
                                canEdit={canEditDocument}
                                onTitleChange={setPresentationTitle}
                                onEnter={() => presentationRef.current?.insertParagraphAfterTitle()}
                            />
                        </div>
                    </ArticleCoverImage>
                )}
                <section
                    className={fullWidth ? 'mx-auto w-full px-10 py-12 sm:px-24' : 'mx-auto max-w-3xl px-10 py-12'}
                >
                    {headerLayout === 'standard' && (
                        <>
                            <ArticleCoverImage
                                originalSize={layout.coverOriginalSize}
                                article={article}
                                workspace={workspace}
                            />
                            <div className="flex items-center gap-3">
                                {canEditDocument ? (
                                    <IconSelector article={article} workspace={workspace} />
                                ) : (
                                    <ArticleIcon
                                        article={article}
                                        className="size-12 shrink-0 text-muted-foreground"
                                        uploadUrl={showArticleIcon.url({ workspace, article })}
                                    />
                                )}
                                <ArticleTitleEditor
                                    key={article.id}
                                    article={article}
                                    workspace={workspace}
                                    className={`min-w-0 break-words ${documentFontClasses[fontFamily]}`}
                                    canEdit={canEditDocument}
                                    onTitleChange={setPresentationTitle}
                                    onEnter={() => presentationRef.current?.insertParagraphAfterTitle()}
                                />
                            </div>
                        </>
                    )}
                    <PlateEditor
                        key={article.id}
                        annotations={annotations}
                        article={{ ...article, title: presentationTitle }}
                        workspace={workspace}
                        document={document}
                        canEdit={canEditDocument}
                        fullWidth={fullWidth}
                        fontFamily={fontFamily}
                        presentationRef={presentationRef}
                        onOutlineChange={updateOutline}
                        onStatisticsChange={updateStatistics}
                        onSavedAt={updateSavedAt}
                        onSaveStateChange={updateSaveIndicator}
                        onInsertBible={(editor) => {
                            if (!editor.selection || !canEditDocument) return;
                            setBibleInsertion({ editor, selection: editor.selection });
                            setInspectorTab('block');
                            setInspectorOpenRequest((value) => value + 1);
                        }}
                        onBlockChange={(next) => {
                            // Removing the slash command also reports the paragraph at the insertion point.
                            if (next) {
                                const selection = next.editor.selection;
                                setBibleInsertion((pending) =>
                                    pending &&
                                    next.type !== 'bible_reference' &&
                                    selection &&
                                    RangeApi.equals(pending.selection, selection)
                                        ? pending
                                        : null,
                                );
                            }
                            setBlock(next);
                            if (next?.type !== 'img') setSelectedImage(null);
                            if (
                                (next?.type === 'block_embed' &&
                                    next.element.url &&
                                    (next.element.id !== block?.element.id || !block?.element.url)) ||
                                next?.type === 'bible_reference' ||
                                ((next?.type === 'child_pages' || next?.type === 'project_block') &&
                                    next.element.id !== block?.element.id)
                            ) {
                                setInspectorTab('block');
                                setInspectorOpenRequest((value) => value + 1);
                            }
                        }}
                        onOpenBlockSettings={(next) => {
                            setBibleInsertion(null);
                            setBlock(next);
                            setInspectorTab('block');
                            setInspectorOpenRequest((value) => value + 1);
                        }}
                        onSelectImage={(editor, element) => {
                            setSelectedImage({ editor, element });
                            setInspectorTab('block');
                            setInspectorOpenRequest((value) => value + 1);
                        }}
                        onSelectTable={(editor, element) => {
                            setSelectedTable(element ? { editor, element } : null);
                            if (element) {
                                setInspectorTab('block');
                                setInspectorOpenRequest((value) => value + 1);
                            }
                        }}
                        onSelectColumns={(editor, element) => {
                            setSelectedColumns(element ? { editor, element } : null);
                            if (element) {
                                setInspectorTab('block');
                                setInspectorOpenRequest((value) => value + 1);
                            }
                        }}
                        onSelectCallout={(editor, element) => {
                            setSelectedCallout(element ? { editor, element } : null);
                            if (element) {
                                setInspectorTab('block');
                                setInspectorOpenRequest((value) => value + 1);
                            }
                        }}
                        onSelectSource={(editor, element, action) => {
                            const definition = getSourceEditor(element?.type);
                            setSelectedSource(
                                action === 'edit' && element && definition && canEditDocument
                                    ? { editor, element, definition }
                                    : null,
                            );
                            setSourceSettings(element && definition?.inspector ? { editor, element } : null);
                            if (definition?.inspector) setInspectorTab('block');
                        }}
                        onSelectChart={(editor, element) => {
                            setSelectedChart(element ? { editor, element } : null);
                            if (element) {
                                setInspectorTab('block');
                                setInspectorOpenRequest((value) => value + 1);
                            }
                        }}
                        onSelectPropertyBlock={(editor, element) => {
                            setSelectedPropertyBlock(element ? { editor, element } : null);
                            if (element) {
                                setInspectorTab('block');
                                setInspectorOpenRequest((value) => value + 1);
                            }
                        }}
                    />
                </section>
            </WorkspaceShell>
        </PropertyBlockDataContext.Provider>
    );
}

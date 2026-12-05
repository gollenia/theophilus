import { Head, router } from '@inertiajs/react';
import type { TElement, Value } from 'platejs';
import type { PlateEditor as EditorInstance } from 'platejs/react';
import { useEffect, useId, useRef, useState } from 'react';
import { ArticleCoverImage } from '@/components/article/ArticleCoverImage';
import { ArticleSummaryEditor } from '@/components/article/ArticleSummaryEditor';
import { ArticleTitleEditor } from '@/components/article/ArticleTitleEditor';
import { BlockInspector, type SelectedBlock } from '@/components/editor/block-inspector';
import { PlateEditor, type PresentationHandle } from '@/components/editor/plate-editor';
import { IconSelector } from '@/components/iconSelector/IconSelector';
import { Button } from '@/components/ui/button';
import { FieldLabel } from '@/components/ui/field';
import { Switch } from '@/components/ui/switch';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';

import { PropertyInspector } from '@/components/views/table/PropertyInspector';
import { csrfHeaders } from '@/components/views/table/propertyValueApi';
import type { CollectionEntry, CollectionProperty } from '@/components/views/table/types';
import { isWorkspaceShortcut } from '@/components/workspace/shortcuts';
import { type ArticleTreeItem, WorkspaceShell, type WorkspaceSummary } from '@/components/workspace/WorkspaceShell';
import { print as printArticle } from '@/routes/articles';
import { update as updateLayout } from '@/routes/articles/layout';
import { store as storeTemplate } from '@/routes/templates';

interface Article {
    id: number;
    title: string;
    summary?: string | null;
    icon?: string | null;
    icon_type?: string | null;
    collection_id?: number | null;
    cover_image_path?: string | null;
    updated_at?: string | null;
    is_template?: boolean;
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
        full_width: boolean;
        header_layout: 'standard' | 'cover';
    } | null;
    propertyInspector: {
        collection: { id: number; name: string };
        entry: CollectionEntry;
        properties: CollectionProperty[];
        canEdit: boolean;
    } | null;
}

export default function ArticleShow({
    article,
    articles,
    workspace,
    workspaces,
    canEditCoverImage,
    canEditDocument,
    document,
    propertyInspector,
}: ArticleShowProps) {
    const fullWidthId = useId();
    const activeArticleId = useRef(article.id);
    activeArticleId.current = article.id;
    const [fullWidth, setFullWidth] = useState(document?.full_width ?? false);
    const [presentationTitle, setPresentationTitle] = useState(article.title);
    const [headerLayout, setHeaderLayout] = useState<'standard' | 'cover'>(document?.header_layout ?? 'standard');
    const [savingLayout, setSavingLayout] = useState(false);
    const [layoutError, setLayoutError] = useState('');
    const [selectedImage, setSelectedImage] = useState<{ editor: EditorInstance; element: TElement } | null>(null);
    const [selectedTable, setSelectedTable] = useState<{ editor: EditorInstance; element: TElement } | null>(null);
    const [selectedColumns, setSelectedColumns] = useState<{ editor: EditorInstance; element: TElement } | null>(null);
    const [selectedCallout, setSelectedCallout] = useState<{ editor: EditorInstance; element: TElement } | null>(null);
    const [selectedEquation, setSelectedEquation] = useState<{ editor: EditorInstance; element: TElement } | null>(
        null,
    );
    const [inspectorTab, setInspectorTab] = useState('document');
    const [inspectorOpenRequest, setInspectorOpenRequest] = useState(0);
    const presentationRef = useRef<PresentationHandle>(null);
    const [block, setBlock] = useState<SelectedBlock | null>(null);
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
        window.addEventListener('keydown', openPrintPreview);
        return () => window.removeEventListener('keydown', openPrintPreview);
    }, [workspace.slug, article.id]);
    // biome-ignore lint/correctness/useExhaustiveDependencies: Reset layout state when navigating to a different article.
    useEffect(() => {
        setPresentationTitle(article.title);
        setFullWidth(document?.full_width ?? false);
        setHeaderLayout(document?.header_layout ?? 'standard');
        setSavingLayout(false);
        setLayoutError('');
    }, [article.id, article.title, document?.full_width, document?.header_layout]);

    async function changeFullWidth(next: boolean) {
        const requestArticleId = article.id;
        const previous = fullWidth;
        setFullWidth(next);
        setSavingLayout(true);
        setLayoutError('');
        try {
            const response = await fetch(updateLayout.url({ workspace, article }), {
                method: 'PATCH',
                headers: csrfHeaders(),
                body: JSON.stringify({ full_width: next }),
            });
            if (!response.ok) throw new Error();
        } catch {
            if (activeArticleId.current === requestArticleId) {
                setFullWidth(previous);
                setLayoutError('Die Dokumentbreite konnte nicht gespeichert werden.');
            }
        } finally {
            if (activeArticleId.current === requestArticleId) setSavingLayout(false);
        }
    }

    async function changeHeaderLayout(next: 'standard' | 'cover') {
        if (next === headerLayout) return;
        const requestArticleId = article.id;
        const previous = headerLayout;
        setHeaderLayout(next);
        setSavingLayout(true);
        setLayoutError('');
        try {
            const response = await fetch(updateLayout.url({ workspace, article }), {
                method: 'PATCH',
                headers: csrfHeaders(),
                body: JSON.stringify({ header_layout: next }),
            });
            if (!response.ok) throw new Error();
        } catch {
            if (activeArticleId.current === requestArticleId) {
                setHeaderLayout(previous);
                setLayoutError('Das Header-Layout konnte nicht gespeichert werden.');
            }
        } finally {
            if (activeArticleId.current === requestArticleId) setSavingLayout(false);
        }
    }
    return (
        <>
            <Head title={article.title} />

            <WorkspaceShell
                inspector={
                    <Tabs
                        key={article.id}
                        value={inspectorTab}
                        onValueChange={(value) => {
                            if (value) setInspectorTab(value);
                        }}
                    >
                        <TabsList variant="line" className="mb-3.5 w-full">
                            <TabsTrigger value="document">Dokument</TabsTrigger>
                            <TabsTrigger value="block">Block</TabsTrigger>
                            {propertyInspector && <TabsTrigger value="properties">Properties</TabsTrigger>}
                        </TabsList>
                        <TabsContent value="document">
                            <h3 className="text-sm font-semibold">Dokument</h3>
                            <p className="mt-2 text-sm text-muted-foreground">{article.title || 'Unbenannt'}</p>
                            <ArticleSummaryEditor
                                key={article.id}
                                article={article}
                                workspace={workspace}
                                canEdit={canEditDocument}
                            />
                            <Button
                                type="button"
                                variant="outline"
                                className="mt-5"
                                aria-keyshortcuts="Control+Alt+V Meta+Alt+V"
                                title="Vortragsmodus (Strg+Alt+V)"
                                onClick={() => presentationRef.current?.openPresentation()}
                            >
                                Vortragsmodus
                            </Button>
                            <fieldset className="mt-5" disabled={!canEditDocument || savingLayout}>
                                <legend className="text-sm font-medium">Header-Layout</legend>
                                <div className="mt-2 grid grid-cols-2 gap-2">
                                    {(
                                        [
                                            ['standard', 'Standard'],
                                            ['cover', 'Titelbild'],
                                        ] as const
                                    ).map(([value, label]) => (
                                        <button
                                            key={value}
                                            type="button"
                                            aria-pressed={headerLayout === value}
                                            onClick={() => void changeHeaderLayout(value)}
                                            className={`grid gap-2 rounded-lg border p-2 text-left text-xs transition-colors disabled:opacity-50 ${headerLayout === value ? 'border-primary bg-accent ring-1 ring-primary' : 'border-border hover:bg-accent'}`}
                                        >
                                            <span
                                                aria-hidden="true"
                                                className="overflow-hidden rounded border bg-background p-1.5"
                                            >
                                                <span
                                                    className={
                                                        value === 'cover'
                                                            ? 'flex h-12 items-end rounded-sm bg-muted-foreground/30 p-1'
                                                            : 'flex h-12 flex-col gap-1'
                                                    }
                                                >
                                                    {value === 'standard' && (
                                                        <span className="h-5 rounded-sm bg-muted-foreground/30" />
                                                    )}
                                                    <span
                                                        className={
                                                            value === 'cover'
                                                                ? 'h-1.5 w-2/3 rounded bg-foreground/70'
                                                                : 'h-1.5 w-2/3 rounded bg-foreground/50'
                                                        }
                                                    />
                                                </span>
                                                <span className="mt-1 block h-1 w-full rounded bg-muted-foreground/25" />
                                                <span className="mt-1 block h-1 w-4/5 rounded bg-muted-foreground/25" />
                                            </span>
                                            <span>{label}</span>
                                        </button>
                                    ))}
                                </div>
                            </fieldset>
                            <div className="mt-5 flex items-center justify-between gap-3">
                                <FieldLabel htmlFor={fullWidthId}>Ganze Breite</FieldLabel>
                                <Switch
                                    id={fullWidthId}
                                    checked={fullWidth}
                                    disabled={!canEditDocument || savingLayout}
                                    onCheckedChange={(checked) => void changeFullWidth(checked)}
                                />
                            </div>
                            {layoutError && (
                                <p role="alert" className="mt-2 text-sm text-destructive">
                                    {layoutError}
                                </p>
                            )}
                        </TabsContent>
                        <TabsContent value="block">
                            <BlockInspector
                                block={block}
                                image={selectedImage}
                                table={selectedTable}
                                columns={selectedColumns}
                                callout={selectedCallout}
                                equation={selectedEquation}
                                workspace={workspace}
                                article={article}
                                canEdit={canEditDocument}
                                onImageChange={setSelectedImage}
                                onTableChange={setSelectedTable}
                                onColumnsChange={setSelectedColumns}
                                onCalloutChange={setSelectedCallout}
                                onEquationChange={setSelectedEquation}
                            />
                        </TabsContent>
                        {propertyInspector && (
                            <TabsContent value="properties">
                                <PropertyInspector key={article.id} workspace={workspace} data={propertyInspector} />
                            </TabsContent>
                        )}
                    </Tabs>
                }
                inspectorOpenRequest={inspectorOpenRequest}
                activeCollectionId={article.collection_id ?? undefined}
                activeArticleId={article.id}
                activeArticleTitle={article.title}
                articles={articles}
                workspace={workspace}
                workspaces={workspaces}
            >
                {headerLayout === 'cover' && (
                    <ArticleCoverImage
                        article={article}
                        workspace={workspace}
                        canEdit={canEditCoverImage}
                        variant="cover"
                    >
                        <div className="px-6 pt-20 pb-5 sm:px-10">
                            <IconSelector article={article} workspace={workspace} cover />
                            <ArticleTitleEditor
                                article={article}
                                workspace={workspace}
                                className="text-white"
                                onTitleChange={setPresentationTitle}
                            />
                        </div>
                    </ArticleCoverImage>
                )}
                <section
                    className={fullWidth ? 'mx-auto w-full px-10 py-12 sm:px-24' : 'mx-auto max-w-3xl px-10 py-12'}
                >
                    {canEditDocument && !article.is_template && (
                        <Button
                            variant="ghost"
                            onClick={() => router.post(storeTemplate.url({ workspace }), { source_id: article.id })}
                        >
                            Aus dieser Seite Vorlage machen
                        </Button>
                    )}
                    {headerLayout === 'standard' && (
                        <>
                            <ArticleCoverImage article={article} workspace={workspace} canEdit={canEditCoverImage} />
                            <IconSelector article={article} workspace={workspace} />
                            <ArticleTitleEditor
                                article={article}
                                workspace={workspace}
                                onTitleChange={setPresentationTitle}
                            />
                        </>
                    )}
                    <PlateEditor
                        key={article.id}
                        article={{ ...article, title: presentationTitle }}
                        workspace={workspace}
                        document={document}
                        canEdit={canEditDocument}
                        fullWidth={fullWidth}
                        presentationRef={presentationRef}
                        onBlockChange={(next) => {
                            setBlock(next);
                            if (next?.type !== 'img') setSelectedImage(null);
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
                        onSelectEquation={(editor, element) => {
                            setSelectedEquation(element ? { editor, element } : null);
                            if (element) {
                                setInspectorTab('block');
                                setInspectorOpenRequest((value) => value + 1);
                            }
                        }}
                    />
                </section>
            </WorkspaceShell>
        </>
    );
}

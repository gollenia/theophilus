import { router } from '@inertiajs/react';
import type { ReactNode } from 'react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { AddWidget } from '@/components/dashboard/DashboardAddWidget';
import { DashboardDecorationWidget } from '@/components/dashboard/DashboardDecorationWidget';
import { DashboardGrid } from '@/components/dashboard/DashboardGrid';
import { DashboardInspector } from '@/components/dashboard/DashboardInspector';
import { DashboardWidgetContent } from '@/components/dashboard/DashboardWidgetContent';
import { normalizeDashboardLayout } from '@/components/dashboard/dashboardGridLayout';
import type { Article, Widget } from '@/components/dashboard/dashboardTypes';
import { defaultChartSettings } from '@/components/dashboard/widgets/chart/chartData';
import { textWidgetColors } from '@/components/dashboard/widgets/text/textWidgetColors';
import { workspaceWidgetHeaders } from '@/components/dashboard/workspaceWidgetHeaders';
import { IconSelectorDialog } from '@/components/iconSelector/IconSelectorDialog';
import { Button } from '@/components/ui/button';
import { csrfHeaders } from '@/components/views/table/propertyValueApi';
import type { CollectionEntry, CollectionProperty } from '@/components/views/table/types';
import { type ArticleTreeItem, WorkspaceShell, type WorkspaceSummary } from '@/components/workspace/WorkspaceShell';
import { prepareChart } from './widgets/chart/chartDraft';
import { locationFields } from './widgets/map/MapSettings';
import { DashboardTasks } from './widgets/tasks/DashboardTasks';

export function Dashboard({
    workspace,
    articles,
    dashboard,
    dashboardVersion,
    dashboardArticles,
    recentArticles,
    newestArticles,
    dashboardCollections,
    dashboardTables,
    saveUrl,
    title,
    embedded,
    workspaceWidget,
    workspaceWidgetAction,
    fullWidth,
    workspaces,
    layoutDisabled,
    layoutError,
    onWidthChange,
}: {
    workspace?: WorkspaceSummary;
    articles: ArticleTreeItem[];
    dashboard: Widget[];
    dashboardVersion: string;
    dashboardArticles: Article[];
    recentArticles: Article[];
    newestArticles: Article[];
    dashboardCollections: {
        id: number;
        name: string;
        properties: CollectionProperty[];
        workspace?: WorkspaceSummary;
    }[];
    dashboardTables: Record<string, { properties: CollectionProperty[]; entries: CollectionEntry[] }>;
    saveUrl: string;
    title?: string;
    embedded?: {
        inspector: HTMLElement | null;
        toolbar: HTMLElement | null;
        openInspector: () => void;
        dataUrl: string;
        collectionId: number;
    };
    workspaceWidget?: ReactNode;
    workspaceWidgetAction?: ReactNode;
    fullWidth: boolean;
    workspaces: WorkspaceSummary[];
    layoutDisabled: boolean;
    layoutError: string;
    onWidthChange: (value: boolean) => void;
}) {
    const { t: tDash } = useTranslation('dashboard');

    const [widgets, setWidgets] = useState<Widget[]>(() => normalizeDashboardLayout(dashboard));
    const hasTasksWidget = widgets.some((widget) => widget.type === 'tasks');
    const hasTaskBoard = !!workspace && widgets.some((widget) => widget.type === 'task_kanban');
    const version = useRef(dashboardVersion);
    const [savedWidgets, setSavedWidgets] = useState<Widget[]>(() => normalizeDashboardLayout(dashboard));
    const [editing, setEditing] = useState(false);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');
    const [iconWidgetId, setIconWidgetId] = useState<string | null>(null);
    const [selectedId, setSelectedId] = useState<string | null>(null);
    const [inspectorTab, setInspectorTab] = useState('dashboard');
    const [inspectorOpenRequest, setInspectorOpenRequest] = useState(0);
    const [previewTables, setPreviewTables] = useState<typeof dashboardTables>({});
    const [previewErrors, setPreviewErrors] = useState<Set<number>>(() => new Set());
    const previewFailed = useCallback((id: number) => {
        setPreviewErrors((ids) => new Set(ids).add(id));
    }, []);
    const requestedPreviews = useRef(new Set<number>());
    const selectedWidget = widgets.find((widget) => widget.id === selectedId);
    const dataUrl = embedded?.dataUrl;
    const selectedCollectionId = selectedWidget?.collection_id;
    // Keep requests alive when the user selects another widget or saves before a preview arrives.
    useEffect(() => {
        if (!dataUrl) return;
        for (const widget of widgets) {
            const id = widget.collection_id;
            if (
                !id ||
                previewErrors.has(id) ||
                dashboardTables[id] ||
                previewTables[id] ||
                requestedPreviews.current.has(id)
            )
                continue;
            requestedPreviews.current.add(id);
            const url = new URL(dataUrl, window.location.href);
            url.searchParams.set('dashboard_preview', String(id));
            fetch(url, { headers: { Accept: 'application/json' } })
                .then(async (response) => {
                    if (!response.ok) throw new Error();
                    const result = await response.json();
                    if (!result.dashboardTables?.[id]) throw new Error();
                    setPreviewTables((tables) => ({ ...tables, ...result.dashboardTables }));
                })
                .catch(() => {
                    previewFailed(id);
                });
        }
    }, [dataUrl, widgets, dashboardTables, previewTables, previewErrors, previewFailed]);
    useEffect(() => {
        if (
            dataUrl ||
            !editing ||
            !selectedCollectionId ||
            previewErrors.has(selectedCollectionId) ||
            dashboardTables[String(selectedCollectionId)] ||
            previewTables[String(selectedCollectionId)] ||
            requestedPreviews.current.has(selectedCollectionId)
        )
            return;
        requestedPreviews.current.add(selectedCollectionId);
        router.reload({
            only: ['dashboardTables'],
            data: { dashboard_preview: selectedCollectionId },
            preserveUrl: true,
            onSuccess: (page) => {
                const loaded = page.props.dashboardTables as typeof dashboardTables | undefined;
                if (!loaded?.[selectedCollectionId]) return previewFailed(selectedCollectionId);
                setPreviewTables((tables) => ({ ...tables, ...loaded }));
            },
            onError: () => previewFailed(selectedCollectionId),
            onNetworkError: () => {
                previewFailed(selectedCollectionId);
                return false;
            },
        });
    }, [editing, selectedCollectionId, dashboardTables, previewTables, dataUrl, previewErrors, previewFailed]);
    const tables = { ...previewTables, ...dashboardTables };
    // biome-ignore lint/correctness/useExhaustiveDependencies: Reset the draft only when switching workspaces.
    useEffect(() => {
        version.current = dashboardVersion;
        setWidgets(normalizeDashboardLayout(dashboard));
        setSavedWidgets(normalizeDashboardLayout(dashboard));
        setEditing(false);
        setSelectedId(null);
        setPreviewTables({});
        setPreviewErrors(new Set());
        requestedPreviews.current.clear();
        setInspectorTab('dashboard');
        setError('');
    }, [workspace?.id]);
    const canEdit = !workspace || workspace.role === 'owner' || workspace.role === 'editor';

    function selectWidget(id: string) {
        setSelectedId(id);
        setInspectorTab('widget');
        if (embedded) embedded.openInspector();
        else setInspectorOpenRequest((request) => request + 1);
    }
    const mapCollection = dashboardCollections.find((item) => locationFields(item).length > 0);
    function add(type: Widget['type']) {
        if (type === 'map' && !mapCollection) return;
        const id = crypto.randomUUID();
        selectWidget(id);
        setWidgets((items) => [
            ...items,
            {
                id,
                type,
                x: 0,
                y: Math.max(0, ...items.map((item) => item.y + item.h)),
                w:
                    type === 'map'
                        ? 6
                        : ['divider', 'heading', 'greeting_heading', 'spacer', 'task_kanban'].includes(type)
                          ? 12
                          : 4,
                h:
                    type === 'mini_calendar'
                        ? 34
                        : type === 'map' || type === 'task_kanban'
                          ? 32
                          : type === 'divider'
                            ? 4
                            : type === 'heading' || type === 'greeting_heading' || type === 'spacer'
                              ? 6
                              : 16,
                grid_version: 2,
                text: '',
                article_id: type === 'article' ? dashboardArticles[0]?.id : null,
                ...(type === 'countdown' && embedded
                    ? { collection_id: embedded.collectionId, countdown: { source: 'collection' as const } }
                    : {}),
                ...(type === 'bible' ? { bible: { mode: 'fixed' as const } } : {}),
                ...(type === 'weather' ? { weather: { mode: 'today' as const } } : {}),
                ...(type === 'greeting_heading' ? { greeting: { show_name: true } } : {}),
                ...(type === 'metric'
                    ? { collection_id: dashboardCollections[0]?.id, metric: { aggregation: 'count' as const } }
                    : {}),
                ...(type === 'collection_table'
                    ? { collection_id: dashboardCollections[0]?.id, property_ids: [] }
                    : {}),
                ...(type === 'map' && mapCollection
                    ? { collection_id: mapCollection.id, map: { property_id: locationFields(mapCollection)[0].id } }
                    : {}),
                ...(type === 'chart'
                    ? { collection_id: dashboardCollections[0]?.id, chart: structuredClone(defaultChartSettings) }
                    : {}),
            },
        ]);
    }
    function change(id: string, updates: Partial<Widget>) {
        if (updates.chart) setError('');
        setWidgets((items) => items.map((item) => (item.id === id ? { ...item, ...updates } : item)));
    }
    async function save() {
        const missing = widgets.find(
            (widget) => widget.type === 'bible' && widget.bible?.mode !== 'daily' && !widget.bible?.reference,
        );
        if (missing) {
            selectWidget(missing.id);
            setError(tDash('chooseBible'));
            return;
        }
        const prepared: Widget[] = [];
        for (const widget of widgets) {
            if (widget.type !== 'chart') {
                prepared.push(widget);
                continue;
            }
            const table = tables[String(widget.collection_id)];
            if (!table || !widget.chart) {
                selectWidget(widget.id);
                setError(tDash('incomplete'));
                return;
            }
            const { chart, error } = prepareChart(widget.chart, table.properties);
            if (error) {
                selectWidget(widget.id);
                setError(tDash(error));
                return;
            }
            prepared.push({ ...widget, chart });
        }
        setSaving(true);
        setError('');
        try {
            const response = await fetch(saveUrl, {
                method: 'PUT',
                headers: csrfHeaders(),
                body: JSON.stringify({ widgets: prepared, version: version.current }),
            });
            if (response.status === 409) {
                setError(tDash('conflict'));
                return;
            }
            if (!response.ok) throw new Error();
            version.current = (await response.json()).version;
            setWidgets(prepared);
            setSavedWidgets(prepared);
            setEditing(false);
            setSelectedId(null);
            if (!embedded) router.reload({ only: ['dashboardTables'] });
        } catch {
            setError(tDash('saveError'));
        } finally {
            setSaving(false);
        }
    }
    const inspector = (
        <DashboardInspector
            fullWidth={fullWidth}
            disabled={layoutDisabled}
            error={layoutError}
            onChange={onWidthChange}
            tab={inspectorTab}
            onTabChange={setInspectorTab}
            editing={editing}
            widget={selectedWidget}
            workspace={workspace}
            articles={articles}
            dashboardArticles={dashboardArticles}
            dashboardCollections={dashboardCollections}
            dashboardTables={tables}
            previewFailed={!!selectedCollectionId && previewErrors.has(selectedCollectionId)}
            change={change}
            onSelectIcon={() => setIconWidgetId(selectedId)}
        />
    );
    const controls = (
        <div className="flex flex-wrap items-center justify-between gap-3">
            {!embedded && <h1 className="text-2xl font-semibold">{title}</h1>}
            {canEdit &&
                (editing ? (
                    <div className="flex flex-wrap gap-2">
                        <AddWidget
                            personal={!workspace}
                            hasTasksWidget={hasTasksWidget}
                            hasTaskBoard={hasTaskBoard}
                            hasArticles={dashboardArticles.length > 0}
                            hasLocations={!!mapCollection}
                            hasCollections={dashboardCollections.length > 0}
                            onAdd={add}
                        />
                        <Button
                            variant="outline"
                            disabled={saving}
                            onClick={() => {
                                setWidgets(savedWidgets);
                                setEditing(false);
                                setSelectedId(null);
                                setError('');
                            }}
                        >
                            {tDash('cancel')}
                        </Button>
                        <Button disabled={saving} onClick={() => void save()}>
                            {saving ? tDash('saving') : tDash('save')}
                        </Button>
                    </div>
                ) : (
                    <Button variant="outline" onClick={() => setEditing(true)}>
                        {tDash('edit')}
                    </Button>
                ))}
        </div>
    );
    const content = (
        <section className={`mx-auto w-full space-y-4 ${embedded ? '' : 'p-6'} ${fullWidth ? '' : 'max-w-7xl'}`}>
            {!embedded && controls}
            {editing && selectedCollectionId && previewErrors.has(selectedCollectionId) && (
                <div role="alert" className="flex items-center gap-2 text-sm text-destructive">
                    {tDash('previewFailed')}
                    <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                            requestedPreviews.current.delete(selectedCollectionId);
                            setPreviewErrors((errors) => {
                                const next = new Set(errors);
                                next.delete(selectedCollectionId);
                                return next;
                            });
                        }}
                    >
                        {tDash('retry')}
                    </Button>
                </div>
            )}
            {error && (
                <p role="alert" className="text-sm text-destructive">
                    {error}
                </p>
            )}
            {widgets.length === 0 && (
                <p className="rounded-lg border border-dashed p-6 text-sm text-muted-foreground">
                    {canEdit ? tDash('emptyEdit') : tDash('empty')}
                </p>
            )}
            <DashboardTasks workspaceId={workspace?.id} mode={hasTaskBoard ? 'all' : hasTasksWidget ? 'open' : null}>
                <DashboardGrid widgets={widgets} setWidgets={setWidgets} editing={editing}>
                    {widgets.map((widget) =>
                        widget.type === 'divider' ||
                        widget.type === 'heading' ||
                        widget.type === 'greeting_heading' ||
                        widget.type === 'spacer' ? (
                            <div key={widget.id} className="group/widget relative">
                                {editing && (
                                    <button
                                        type="button"
                                        aria-label={tDash('selectWidget', {
                                            name: workspaceWidgetHeaders[widget.type].defaultTitle,
                                        })}
                                        aria-pressed={selectedId === widget.id}
                                        onClick={() => selectWidget(widget.id)}
                                        className={`absolute inset-0 z-10 cursor-grab rounded-md active:cursor-grabbing ${selectedId === widget.id ? 'ring-2 ring-sky-500' : 'group-hover/widget:ring-1 group-hover/widget:ring-sky-500/50'}`}
                                    />
                                )}
                                <DashboardDecorationWidget
                                    widget={widget}
                                    editing={editing}
                                    onRemove={() =>
                                        setWidgets((items) => items.filter((item) => item.id !== widget.id))
                                    }
                                />
                            </div>
                        ) : (
                            <div
                                key={widget.id}
                                className={`group/widget flex flex-col overflow-hidden text-card-foreground ${widget.show_border === false ? 'bg-transparent' : `rounded-lg border ${widget.type === 'text' ? (textWidgetColors[widget.color ?? 'default']?.className ?? textWidgetColors.default.className) : 'bg-card border-neutral-300 dark:border-border'}`}`}
                            >
                                {editing && (
                                    <button
                                        type="button"
                                        aria-label={tDash('selectWidget', {
                                            name: workspaceWidgetHeaders[widget.type].defaultTitle,
                                        })}
                                        aria-pressed={selectedId === widget.id}
                                        onClick={() => selectWidget(widget.id)}
                                        className={`absolute inset-0 z-10 cursor-grab rounded-lg active:cursor-grabbing ${selectedId === widget.id ? 'ring-2 ring-inset ring-sky-500' : 'ring-inset group-hover/widget:ring-1 group-hover/widget:ring-sky-500/50'}`}
                                    />
                                )}
                                <DashboardWidgetContent
                                    widget={widget}
                                    editing={editing}
                                    workspace={workspace}
                                    articles={articles}
                                    dashboardArticles={dashboardArticles}
                                    recentArticles={recentArticles}
                                    newestArticles={newestArticles}
                                    dashboardCollections={dashboardCollections}
                                    dashboardTables={tables}
                                    change={change}
                                    onRemove={() =>
                                        setWidgets((items) => items.filter((item) => item.id !== widget.id))
                                    }
                                    workspaceWidget={workspaceWidget}
                                    workspaceWidgetAction={workspaceWidgetAction}
                                />
                            </div>
                        ),
                    )}
                </DashboardGrid>
            </DashboardTasks>
            <IconSelectorDialog
                open={iconWidgetId !== null}
                onOpenChange={(open) => {
                    if (!open) setIconWidgetId(null);
                }}
                title={tDash('widgetIcon')}
                description={tDash('headerIcon')}
                onSelectIcon={(icon_type, icon) => {
                    if (iconWidgetId) change(iconWidgetId, { icon_type, icon });
                    setIconWidgetId(null);
                }}
            />
        </section>
    );
    if (embedded) {
        return (
            <>
                {embedded.inspector && createPortal(inspector, embedded.inspector)}
                {embedded.toolbar && createPortal(controls, embedded.toolbar)}
                {content}
            </>
        );
    }
    return (
        <WorkspaceShell
            articles={articles}
            workspace={workspace}
            workspaces={workspaces}
            inspectorOpenRequest={inspectorOpenRequest}
            inspector={inspector}
        >
            {content}
        </WorkspaceShell>
    );
}

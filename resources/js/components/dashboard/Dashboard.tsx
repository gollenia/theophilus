import type { ReactNode } from 'react';
import { useEffect, useMemo, useRef, useState } from 'react';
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
import { index, show } from '@/routes/workspaces';
import { collectionSource, dashboardRequest, previewFields } from './dashboardSources';
import { prepareChart } from './widgets/chart/chartDraft';
import { locationFields } from './widgets/map/MapSettings';
import { DashboardTasks } from './widgets/tasks/DashboardTasks';

export function Dashboard({
    workspace,
    articles,
    dashboard,
    dashboardVersion,
    dashboardArticles: initialDashboardArticles,
    recentArticles: initialRecentArticles,
    newestArticles: initialNewestArticles,
    dashboardCollections: initialDashboardCollections,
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
    const savedPreviews = useRef<typeof dashboardTables>({});
    const [previewErrors, setPreviewErrors] = useState<Set<number>>(() => new Set());
    const dataUrl = embedded?.dataUrl ?? (workspace ? show.url(workspace) : index.url());
    const selectedWidget = widgets.find((widget) => widget.id === selectedId);
    const selectedCollectionId = collectionSource(selectedWidget);
    const signature = selectedCollectionId ? previewFields(widgets, selectedCollectionId) : '';
    const [attempt, retry] = useState(0);
    const [choice, setChoice] = useState<Widget['type'] | null>(null);
    const activeType =
        choice ??
        (selectedWidget?.type === 'countdown' &&
        selectedWidget.countdown?.source !== 'collection' &&
        selectedWidget.countdown?.source
            ? undefined
            : selectedWidget?.type);
    const needsCollections =
        !!activeType && ['chart', 'collection_table', 'map', 'metric', 'countdown'].includes(activeType);
    const articleOptions = useDashboardSource<Article[]>(
        dataUrl,
        'articles',
        'dashboardArticles',
        editing && activeType === 'article',
    );
    const collectionOptions = useDashboardSource<typeof initialDashboardCollections>(
        dataUrl,
        'collections',
        'dashboardCollections',
        editing && needsCollections,
    );
    const newest = useDashboardSource<Article[]>(
        dataUrl,
        'newest',
        'newestArticles',
        widgets.some((w) => w.type === 'newest') && !dashboard.some((w) => w.type === 'newest'),
    );
    const recent = useDashboardSource<Article[]>(
        dataUrl,
        'recent',
        'recentArticles',
        widgets.some((w) => w.type === 'recent') && !dashboard.some((w) => w.type === 'recent'),
    );
    const dashboardArticles = articleOptions.data ?? initialDashboardArticles;
    const dashboardCollections = useMemo(() => {
        if (!collectionOptions.data) return initialDashboardCollections;
        const id = embedded?.collectionId;
        if (!id) return collectionOptions.data;
        return [...collectionOptions.data].sort((a, b) => Number(b.id === id) - Number(a.id === id));
    }, [collectionOptions.data, initialDashboardCollections, embedded?.collectionId]);
    const newestArticles = newest.data ?? initialNewestArticles;
    const recentArticles = recent.data ?? initialRecentArticles;
    const optionsStatus = articleOptions.status ?? collectionOptions.status;
    const sourceFailed = optionsStatus === 'failed' || newest.status === 'failed' || recent.status === 'failed';
    const requestedPreviews = useRef(new Map<number, { fields: string; request: AbortController }>());
    useEffect(() => {
        const id = selectedCollectionId;
        if (!editing || !id) return;
        const previous = requestedPreviews.current.get(id);
        if (previous?.fields === signature) return;
        previous?.request.abort();
        const request = new AbortController();
        requestedPreviews.current.set(id, { fields: signature, request });
        dashboardRequest<{ dashboardTables: typeof dashboardTables }>(
            dataUrl,
            { dashboard_preview: String(id), dashboard_fields: signature },
            request.signal,
        )
            .then((result) => {
                if (request.signal.aborted) return;
                const table = result.dashboardTables[id];
                if (!table) throw new Error();
                setPreviewTables((old) => ({ ...old, [id]: table }));
                setPreviewErrors((old) => {
                    const next = new Set(old);
                    next.delete(id);
                    return next;
                });
            })
            .catch(() => {
                if (!request.signal.aborted) setPreviewErrors((old) => new Set(old).add(id));
            });
    }, [selectedCollectionId, signature, editing, dataUrl, attempt]);
    const tables = { ...dashboardTables, ...previewTables };
    useEffect(() => {
        version.current = dashboardVersion;
        setWidgets(normalizeDashboardLayout(dashboard));
        setSavedWidgets(normalizeDashboardLayout(dashboard));
        setEditing(false);
        setSelectedId(null);
        savedPreviews.current = {};
        setPreviewTables({});
        setPreviewErrors(new Set());
        setInspectorTab('dashboard');
        setError('');
        setChoice(null);
        const requests = requestedPreviews.current;
        return () => {
            for (const item of requests.values()) item.request.abort();
            requests.clear();
        };
    }, [workspace?.id, dataUrl]);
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
            savedPreviews.current = previewTables;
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
                            onChoice={setChoice}
                            optionsStatus={optionsStatus}
                            onAdd={add}
                        />
                        <Button
                            variant="outline"
                            disabled={saving}
                            onClick={() => {
                                for (const item of requestedPreviews.current.values()) item.request.abort();
                                requestedPreviews.current.clear();
                                setPreviewTables(savedPreviews.current);
                                setPreviewErrors(new Set());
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
                            retry((value) => value + 1);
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
            {sourceFailed && (
                <p role="alert" className="text-sm text-destructive">
                    {tDash('previewFailed')}
                </p>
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

function useDashboardSource<T>(url: string, option: string, key: string, active: boolean) {
    const [result, setResult] = useState<{ scope: string; data?: T; failed?: boolean }>();
    const scope = url;
    const data = result?.scope === scope ? result.data : undefined;
    useEffect(() => {
        if (!active || data) return;
        const request = new AbortController();
        setResult({ scope });
        dashboardRequest<Record<string, T>>(url, { dashboard_options: option }, request.signal)
            .then((payload) => {
                if (!request.signal.aborted) setResult({ scope, data: payload[key] });
            })
            .catch(() => {
                if (!request.signal.aborted) setResult({ scope, failed: true });
            });
        return () => request.abort();
    }, [active, data, key, option, scope, url]);
    const status = !active || data ? null : result?.failed ? ('failed' as const) : ('loading' as const);
    return { data, status };
}

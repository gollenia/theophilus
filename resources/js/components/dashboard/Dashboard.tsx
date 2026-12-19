import { router } from '@inertiajs/react';
import {
    Binary,
    Bookmark,
    ChartColumn,
    Clock3,
    FilePlus2,
    FileSymlink,
    Heading,
    Hourglass,
    Minus,
    Space,
    Table2,
    Text,
} from 'lucide-react';
import type { ReactNode } from 'react';
import { useEffect, useRef, useState } from 'react';
import { defaultChartSettings } from '@/components/dashboard/chartData';
import { AddWidget } from '@/components/dashboard/DashboardAddWidget';
import { DashboardDecorationWidget } from '@/components/dashboard/DashboardDecorationWidget';
import { DashboardGrid } from '@/components/dashboard/DashboardGrid';
import { DashboardInspector } from '@/components/dashboard/DashboardInspector';
import { DashboardWidgetContent } from '@/components/dashboard/DashboardWidgetContent';
import { normalizeDashboardLayout } from '@/components/dashboard/dashboardGridLayout';
import type { Article, Widget } from '@/components/dashboard/dashboardTypes';
import { textWidgetColors } from '@/components/dashboard/textWidgetColors';
import { workspaceWidgetHeaders } from '@/components/dashboard/workspaceWidgetHeaders';
import { IconSelectorDialog } from '@/components/iconSelector/IconSelectorDialog';
import { Button } from '@/components/ui/button';
import { csrfHeaders } from '@/components/views/table/propertyValueApi';
import type { CollectionEntry, CollectionProperty } from '@/components/views/table/types';
import { type ArticleTreeItem, WorkspaceShell, type WorkspaceSummary } from '@/components/workspace/WorkspaceShell';

export function Dashboard({
    workspace,
    articles,
    dashboard,
    dashboardArticles,
    recentArticles,
    newestArticles,
    dashboardCollections,
    dashboardTables,
    saveUrl,
    title,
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
    title: string;
    workspaceWidget?: ReactNode;
    workspaceWidgetAction?: ReactNode;
    fullWidth: boolean;
    workspaces: WorkspaceSummary[];
    layoutDisabled: boolean;
    layoutError: string;
    onWidthChange: (value: boolean) => void;
}) {
    const [widgets, setWidgets] = useState<Widget[]>(() => normalizeDashboardLayout(dashboard));
    const [savedWidgets, setSavedWidgets] = useState<Widget[]>(() => normalizeDashboardLayout(dashboard));
    const [editing, setEditing] = useState(false);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');
    const [iconWidgetId, setIconWidgetId] = useState<string | null>(null);
    const [selectedId, setSelectedId] = useState<string | null>(null);
    const [inspectorTab, setInspectorTab] = useState('dashboard');
    const [inspectorOpenRequest, setInspectorOpenRequest] = useState(0);
    const [previewTables, setPreviewTables] = useState<typeof dashboardTables>({});
    const requestedPreviews = useRef(new Set<number>());
    const selectedWidget = widgets.find((widget) => widget.id === selectedId);
    const selectedCollectionId = selectedWidget?.collection_id;
    useEffect(() => {
        if (
            !editing ||
            !selectedCollectionId ||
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
            onSuccess: (page) =>
                setPreviewTables((tables) => ({
                    ...tables,
                    ...(page.props.dashboardTables as typeof dashboardTables),
                })),
        });
    }, [editing, selectedCollectionId, dashboardTables, previewTables]);
    const tables = { ...previewTables, ...dashboardTables };
    // biome-ignore lint/correctness/useExhaustiveDependencies: Reset the draft only when switching workspaces.
    useEffect(() => {
        setWidgets(normalizeDashboardLayout(dashboard));
        setSavedWidgets(normalizeDashboardLayout(dashboard));
        setEditing(false);
        setSelectedId(null);
        setPreviewTables({});
        requestedPreviews.current.clear();
        setInspectorTab('dashboard');
        setError('');
    }, [workspace?.id]);
    const canEdit = !workspace || workspace.role === 'owner' || workspace.role === 'editor';

    function selectWidget(id: string) {
        setSelectedId(id);
        setInspectorTab('widget');
        setInspectorOpenRequest((request) => request + 1);
    }
    function add(type: Widget['type']) {
        const id = crypto.randomUUID();
        selectWidget(id);
        setWidgets((items) => [
            ...items,
            {
                id,
                type,
                x: 0,
                y: Math.max(0, ...items.map((item) => item.y + item.h)),
                w: type === 'divider' || type === 'heading' || type === 'spacer' ? 12 : 4,
                h: type === 'divider' ? 4 : type === 'heading' || type === 'spacer' ? 6 : 16,
                grid_version: 2,
                text: '',
                article_id: type === 'article' ? dashboardArticles[0]?.id : null,
                ...(type === 'collection_table'
                    ? { collection_id: dashboardCollections[0]?.id, property_ids: [] }
                    : {}),
                ...(type === 'chart'
                    ? { collection_id: dashboardCollections[0]?.id, chart: structuredClone(defaultChartSettings) }
                    : {}),
            },
        ]);
    }
    function change(id: string, updates: Partial<Widget>) {
        setWidgets((items) => items.map((item) => (item.id === id ? { ...item, ...updates } : item)));
    }
    async function save() {
        setSaving(true);
        setError('');
        try {
            const response = await fetch(saveUrl, {
                method: 'PUT',
                headers: csrfHeaders(),
                body: JSON.stringify({ widgets }),
            });
            if (!response.ok) throw new Error();
            setSavedWidgets(widgets);
            setEditing(false);
            setSelectedId(null);
            router.reload({ only: ['dashboardTables'] });
        } catch {
            setError('Das Dashboard konnte nicht gespeichert werden.');
        } finally {
            setSaving(false);
        }
    }
    return (
        <WorkspaceShell
            articles={articles}
            workspace={workspace}
            workspaces={workspaces}
            inspectorOpenRequest={inspectorOpenRequest}
            inspector={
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
                    change={change}
                    onSelectIcon={() => setIconWidgetId(selectedId)}
                    onRemove={() => {
                        setWidgets((items) => items.filter((item) => item.id !== selectedId));
                        setSelectedId(null);
                    }}
                />
            }
        >
            <section className={`mx-auto w-full space-y-4 p-6 ${fullWidth ? '' : 'max-w-7xl'}`}>
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <h1 className="text-2xl font-semibold">{title}</h1>
                    {canEdit &&
                        (editing ? (
                            <div className="flex flex-wrap gap-2">
                                <AddWidget
                                    choices={[
                                        ...(!workspace
                                            ? [{ type: 'workspaces' as const, label: 'Workspaces', icon: Space }]
                                            : []),
                                        { type: 'text', label: 'Text', icon: Text },
                                        { type: 'hex_converter', label: 'Hex-Dezimal-Umrechner', icon: Binary },
                                        { type: 'countdown', label: 'Countdown', icon: Hourglass },
                                        { type: 'bookmarks', label: 'Lesezeichen', icon: Bookmark },
                                        { type: 'heading', label: 'Überschrift', icon: Heading },
                                        { type: 'divider', label: 'Trennlinie', icon: Minus },
                                        { type: 'spacer', label: 'Abstand', icon: Space },
                                        {
                                            type: 'article',
                                            label: 'Dokument verlinken',
                                            icon: FileSymlink,
                                            disabled: dashboardArticles.length === 0,
                                            reason: 'Keine Dokumente vorhanden',
                                        },
                                        { type: 'recent', label: 'Zuletzt verwendet', icon: Clock3 },
                                        { type: 'newest', label: 'Neueste Seiten', icon: FilePlus2 },
                                        {
                                            type: 'collection_table',
                                            label: 'Sammlungstabelle',
                                            icon: Table2,
                                            disabled: dashboardCollections.length === 0,
                                            reason: 'Keine Sammlungen vorhanden',
                                        },
                                        {
                                            type: 'chart',
                                            label: 'Diagramm',
                                            icon: ChartColumn,
                                            disabled: dashboardCollections.length === 0,
                                            reason: 'Keine Sammlungen vorhanden',
                                        },
                                    ]}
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
                                    Abbrechen
                                </Button>
                                <Button disabled={saving} onClick={() => void save()}>
                                    {saving ? 'Speichern …' : 'Speichern'}
                                </Button>
                            </div>
                        ) : (
                            <Button variant="outline" onClick={() => setEditing(true)}>
                                Dashboard bearbeiten
                            </Button>
                        ))}
                </div>
                {error && (
                    <p role="alert" className="text-sm text-destructive">
                        {error}
                    </p>
                )}
                {widgets.length === 0 && (
                    <p className="rounded-lg border border-dashed p-6 text-sm text-muted-foreground">
                        {canEdit
                            ? 'Gestalte dieses Dashboard mit Text und Dokumenten.'
                            : 'Dieses Dashboard enthält noch keine Widgets.'}
                    </p>
                )}
                <DashboardGrid widgets={widgets} setWidgets={setWidgets} editing={editing}>
                    {widgets.map((widget) =>
                        widget.type === 'divider' || widget.type === 'heading' || widget.type === 'spacer' ? (
                            <div key={widget.id} className="group/widget relative">
                                {editing && (
                                    <button
                                        type="button"
                                        aria-label={`${widget.type === 'heading' ? 'Überschrift' : widget.type === 'divider' ? 'Trennlinie' : 'Abstandshalter'} auswählen`}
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
                                        aria-label={`${workspaceWidgetHeaders[widget.type].defaultTitle} auswählen`}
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
                <IconSelectorDialog
                    open={iconWidgetId !== null}
                    onOpenChange={(open) => {
                        if (!open) setIconWidgetId(null);
                    }}
                    title="Widget-Icon"
                    description="Wähle ein Icon für den Header."
                    onSelectIcon={(icon_type, icon) => {
                        if (iconWidgetId) change(iconWidgetId, { icon_type, icon });
                        setIconWidgetId(null);
                    }}
                />
            </section>
        </WorkspaceShell>
    );
}

import { Head, router } from '@inertiajs/react';
import { ChartColumn, Clock3, FilePlus2, FileSymlink, Heading, Minus, Space, Table2, Text } from 'lucide-react';
import { useEffect, useState } from 'react';
import { ArticleWidget } from '@/components/dashboard/ArticleWidget';
import { ChartWidget } from '@/components/dashboard/ChartWidget';
import { CollectionTableWidget } from '@/components/dashboard/CollectionTableWidget';
import { defaultChartSettings } from '@/components/dashboard/chartData';
import { AddWidget } from '@/components/dashboard/DashboardAddWidget';
import { DashboardDecorationWidget } from '@/components/dashboard/DashboardDecorationWidget';
import { DashboardGrid } from '@/components/dashboard/DashboardGrid';
import { normalizeDashboardLayout } from '@/components/dashboard/dashboardGrid';
import type { Article, Widget } from '@/components/dashboard/dashboardTypes';
import { NewestPagesWidget } from '@/components/dashboard/NewestPagesWidget';
import { RecentPagesWidget } from '@/components/dashboard/RecentPagesWidget';
import { TextWidget } from '@/components/dashboard/TextWidget';
import { textWidgetColors } from '@/components/dashboard/textWidgetColors';
import { WorkspaceWidgetHeader } from '@/components/dashboard/WorkspaceWidgetHeader';
import { workspaceWidgetHeaders } from '@/components/dashboard/workspaceWidgetHeaders';
import { IconSelectorDialog } from '@/components/iconSelector/IconSelectorDialog';
import { Button } from '@/components/ui/button';
import { csrfHeaders } from '@/components/views/table/propertyValueApi';
import type { CollectionEntry, CollectionProperty } from '@/components/views/table/types';
import { type ArticleTreeItem, WorkspaceShell, type WorkspaceSummary } from '@/components/workspace/WorkspaceShell';
import { show as showCollection } from '@/routes/collections';
import { update as updateDashboard } from '@/routes/workspaces/dashboard';

export default function WorkspaceShow({
    workspace,
    workspaces,
    articles,
    dashboard,
    dashboardArticles,
    recentArticles,
    newestArticles,
    dashboardCollections,
    dashboardTables,
}: {
    workspace: WorkspaceSummary;
    workspaces: WorkspaceSummary[];
    articles: ArticleTreeItem[];
    dashboard: Widget[];
    dashboardArticles: Article[];
    recentArticles: Article[];
    newestArticles: Article[];
    dashboardCollections: { id: number; name: string; properties: CollectionProperty[] }[];
    dashboardTables: Record<string, { properties: CollectionProperty[]; entries: CollectionEntry[] }>;
}) {
    const [widgets, setWidgets] = useState<Widget[]>(() => normalizeDashboardLayout(dashboard));
    const [savedWidgets, setSavedWidgets] = useState<Widget[]>(() => normalizeDashboardLayout(dashboard));
    const [editing, setEditing] = useState(false);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');
    const [iconWidgetId, setIconWidgetId] = useState<string | null>(null);
    // biome-ignore lint/correctness/useExhaustiveDependencies: Reset the draft only when switching workspaces.
    useEffect(() => {
        setWidgets(normalizeDashboardLayout(dashboard));
        setSavedWidgets(normalizeDashboardLayout(dashboard));
        setEditing(false);
        setError('');
    }, [workspace.id]);
    const canEdit = workspace.role === 'owner' || workspace.role === 'editor';

    function add(type: Widget['type']) {
        setWidgets((items) => [
            ...items,
            {
                id: crypto.randomUUID(),
                type,
                x: 0,
                y: Math.max(0, ...items.map((item) => item.y + item.h)),
                w: type === 'divider' || type === 'heading' || type === 'spacer' ? 12 : 4,
                h: type === 'divider' ? 4 : type === 'heading' || type === 'spacer' ? 6 : 16,
                grid_version: 2,
                text: '',
                ...(type === 'heading' ? { title: 'Überschrift' } : {}),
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
            const response = await fetch(updateDashboard.url(workspace), {
                method: 'PUT',
                headers: csrfHeaders(),
                body: JSON.stringify({ widgets }),
            });
            if (!response.ok) throw new Error();
            setSavedWidgets(widgets);
            setEditing(false);
            router.reload({ only: ['dashboardTables'] });
        } catch {
            setError('Das Dashboard konnte nicht gespeichert werden.');
        } finally {
            setSaving(false);
        }
    }
    return (
        <>
            <Head title={workspace.name} />
            <WorkspaceShell articles={articles} workspace={workspace} workspaces={workspaces}>
                <section className="mx-auto w-full max-w-7xl space-y-4 p-6">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <h1 className="text-2xl font-semibold">{workspace.name}</h1>
                        {canEdit &&
                            (editing ? (
                                <div className="flex flex-wrap gap-2">
                                    <AddWidget
                                        choices={[
                                            { type: 'text', label: 'Text', icon: Text },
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
                                <div key={widget.id}>
                                    <DashboardDecorationWidget
                                        widget={widget}
                                        editing={editing}
                                        change={change}
                                        onRemove={() =>
                                            setWidgets((items) => items.filter((item) => item.id !== widget.id))
                                        }
                                    />
                                </div>
                            ) : (
                                <div
                                    key={widget.id}
                                    className={`flex flex-col overflow-hidden rounded-lg border text-card-foreground ${widget.type === 'text' ? (textWidgetColors[widget.color ?? 'default']?.className ?? textWidgetColors.default.className) : 'bg-card border-neutral-300 dark:border-border'}`}
                                >
                                    <WorkspaceWidgetHeader
                                        widget={widget}
                                        editing={editing}
                                        collectionUrl={
                                            widget.type === 'collection_table' &&
                                            dashboardCollections.some(
                                                (collection) => collection.id === widget.collection_id,
                                            ) &&
                                            widget.collection_id
                                                ? showCollection.url({ workspace, collection: widget.collection_id })
                                                : undefined
                                        }
                                        options={workspaceWidgetHeaders[widget.type]}
                                        title={workspaceWidgetHeaders[widget.type].getTitle?.(
                                            dashboardCollections.find(
                                                (collection) => collection.id === widget.collection_id,
                                            )?.name,
                                        )}
                                        change={change}
                                        onRemove={() =>
                                            setWidgets((items) => items.filter((item) => item.id !== widget.id))
                                        }
                                        onSelectIcon={() => setIconWidgetId(widget.id)}
                                    />
                                    {!editing && widget.type === 'article' ? (
                                        <ArticleWidget
                                            widget={widget}
                                            articles={dashboardArticles}
                                            navigation={articles}
                                            workspace={workspace}
                                            editing={false}
                                            change={change}
                                        />
                                    ) : (
                                        <div
                                            className={`flex min-h-0 flex-1 flex-col overflow-y-auto ${widget.type === 'newest' || widget.type === 'recent' || (widget.type === 'collection_table' && !editing) ? '' : 'p-4'}`}
                                        >
                                            {widget.type === 'chart' ? (
                                                <ChartWidget
                                                    widget={widget}
                                                    editing={editing}
                                                    dashboardCollections={dashboardCollections}
                                                    dashboardTables={dashboardTables}
                                                    change={change}
                                                />
                                            ) : widget.type === 'collection_table' ? (
                                                <CollectionTableWidget
                                                    widget={widget}
                                                    editing={editing}
                                                    dashboardCollections={dashboardCollections}
                                                    dashboardTables={dashboardTables}
                                                    change={change}
                                                    workspace={workspace}
                                                />
                                            ) : widget.type === 'newest' ? (
                                                <NewestPagesWidget articles={newestArticles} workspace={workspace} />
                                            ) : widget.type === 'recent' ? (
                                                <RecentPagesWidget articles={recentArticles} workspace={workspace} />
                                            ) : widget.type === 'text' ? (
                                                <TextWidget widget={widget} editing={editing} change={change} />
                                            ) : (
                                                <ArticleWidget
                                                    widget={widget}
                                                    articles={dashboardArticles}
                                                    navigation={articles}
                                                    workspace={workspace}
                                                    editing={editing}
                                                    change={change}
                                                />
                                            )}
                                        </div>
                                    )}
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
        </>
    );
}

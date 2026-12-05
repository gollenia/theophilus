import { Head, router } from '@inertiajs/react';
import { ChartColumn, Clock3, FilePlus2, FileSymlink, Table2, Text } from 'lucide-react';
import { useEffect, useState } from 'react';
import { ArticleWidget } from '@/components/dashboard/ArticleWidget';
import { ChartWidget } from '@/components/dashboard/ChartWidget';
import { CollectionTableWidget } from '@/components/dashboard/CollectionTableWidget';
import { defaultChartSettings } from '@/components/dashboard/chartData';
import { AddWidget } from '@/components/dashboard/DashboardAddWidget';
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
                w: 4,
                h: 16,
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
                                                label: 'Collection-Tabelle',
                                                icon: Table2,
                                                disabled: dashboardCollections.length === 0,
                                                reason: 'Keine Collections vorhanden',
                                            },
                                            {
                                                type: 'chart',
                                                label: 'Diagramm',
                                                icon: ChartColumn,
                                                disabled: dashboardCollections.length === 0,
                                                reason: 'Keine Collections vorhanden',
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
                        {widgets.map((widget) => (
                            <div
                                key={widget.id}
                                className={`flex flex-col overflow-hidden rounded-lg border border-neutral-300 text-card-foreground dark:border-border ${widget.type === 'text' ? (textWidgetColors[widget.color ?? 'default']?.className ?? 'bg-card') : 'bg-card'}`}
                            >
                                <WorkspaceWidgetHeader
                                    widget={widget}
                                    editing={editing}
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
                                                workspace={workspace}
                                                editing={editing}
                                                change={change}
                                            />
                                        )}
                                        {editing && (
                                            <div
                                                className={`mt-2 flex flex-wrap gap-1 ${widget.type === 'newest' || widget.type === 'recent' ? 'px-4' : ''}`}
                                            >
                                                {(
                                                    [
                                                        ['↑', -1],
                                                        ['↓', 1],
                                                    ] as const
                                                ).map(([label, dy]) => (
                                                    <Button
                                                        key={label}
                                                        type="button"
                                                        variant="outline"
                                                        size="sm"
                                                        className="h-7 px-2 text-xs"
                                                        onClick={() =>
                                                            change(widget.id, {
                                                                y: Math.max(0, widget.y + dy),
                                                            })
                                                        }
                                                    >
                                                        {label}
                                                    </Button>
                                                ))}
                                            </div>
                                        )}
                                    </div>
                                )}
                            </div>
                        ))}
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

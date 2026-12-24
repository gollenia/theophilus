import { Paintbrush, Settings2, SlidersHorizontal } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { InspectorSection } from '@/components/ui/inspector-section';
import { Switch } from '@/components/ui/switch';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import type { ArticleTreeItem, WorkspaceSummary } from '@/components/workspace/WorkspaceShell';
import type { DashboardCollection, DashboardTable } from './DashboardWidgetContent';
import type { Article, Widget } from './dashboardTypes';
import { WidgetIcon } from './WidgetTitle';
import { ArticleWidget } from './widgets/article/ArticleWidget';
import { BibleSettings } from './widgets/bible/BibleSettings';
import { BookmarksSettings } from './widgets/bookmarks/BookmarksSettings';
import { CollectionChartEditor } from './widgets/chart/CollectionChartEditor';
import { defaultChartSettings } from './widgets/chart/chartData';
import { CollectionTableWidget } from './widgets/collection_table/CollectionTableWidget';
import { CountdownSettings } from './widgets/countdown/CountdownSettings';
import { MapSettings } from './widgets/map/MapSettings';
import { MetricSettings } from './widgets/metric/MetricSettings';
import { TextWidget } from './widgets/text/TextWidget';
import { WeatherSettings } from './widgets/weather/WeatherSettings';
import { workspaceWidgetHeaders } from './workspaceWidgetHeaders';

export function DashboardInspector({
    fullWidth,
    disabled,
    error,
    onChange,
    tab,
    onTabChange,
    editing,
    widget,
    workspace,
    articles,
    dashboardArticles,
    dashboardCollections,
    dashboardTables,
    previewFailed,
    change,
    onSelectIcon,
}: {
    fullWidth: boolean;
    disabled: boolean;
    error: string;
    onChange: (value: boolean) => void;
    tab: string;
    onTabChange: (value: string) => void;
    editing: boolean;
    widget?: Widget;
    workspace?: WorkspaceSummary;
    articles: ArticleTreeItem[];
    dashboardArticles: Article[];
    dashboardCollections: DashboardCollection[];
    dashboardTables: Record<string, DashboardTable>;
    previewFailed: boolean;
    change: (id: string, updates: Partial<Widget>) => void;
    onSelectIcon: () => void;
}) {
    const { t: tDash } = useTranslation('dashboard');

    return (
        <Tabs
            value={tab}
            onValueChange={(value) => {
                if (typeof value === 'string') onTabChange(value);
            }}
        >
            <TabsList variant="inspector">
                <TabsTrigger value="dashboard">{tDash('dashboard')}</TabsTrigger>
                <TabsTrigger value="widget">{tDash('widget')}</TabsTrigger>
            </TabsList>
            <TabsContent value="dashboard">
                <InspectorSection title={tDash('layout')} icon={<Settings2 />}>
                    <fieldset className="mt-2" disabled={disabled}>
                        <legend className="text-sm font-medium">{tDash('width')}</legend>
                        <div className="mt-2 grid grid-cols-2 gap-2">
                            {(
                                [
                                    { value: false, label: tDash('normalWidth') },
                                    { value: true, label: tDash('fullWidth') },
                                ] as const
                            ).map(({ value, label }) => (
                                <button
                                    key={label}
                                    type="button"
                                    aria-pressed={fullWidth === value}
                                    onClick={() => onChange(value)}
                                    className={`grid gap-2 rounded-lg border p-2 text-left text-xs transition-colors disabled:opacity-50 ${fullWidth === value ? 'border-primary bg-accent ring-1 ring-primary' : 'border-border hover:bg-accent'}`}
                                >
                                    <span
                                        aria-hidden="true"
                                        className="flex h-16 items-center justify-center rounded border bg-background p-1.5"
                                    >
                                        <span className={`grid h-full grid-cols-2 gap-1 ${value ? 'w-full' : 'w-2/3'}`}>
                                            <span className="rounded-sm bg-muted-foreground/30" />
                                            <span className="rounded-sm bg-muted-foreground/30" />
                                            <span className="col-span-2 rounded-sm bg-muted-foreground/20" />
                                        </span>
                                    </span>
                                    <span>{label}</span>
                                </button>
                            ))}
                        </div>
                    </fieldset>
                    {error && (
                        <p role="alert" className="mt-2 text-sm text-destructive">
                            {error}
                        </p>
                    )}
                </InspectorSection>
            </TabsContent>
            <TabsContent className="min-w-0 space-y-3" value="widget">
                {!editing || !widget ? (
                    <p className="text-sm text-muted-foreground">
                        {editing ? tDash('pickWidget') : tDash('editFirst')}
                    </p>
                ) : (
                    <>
                        <InspectorSection title={tDash('appearance')} icon={<Paintbrush />}>
                            <div className="flex flex-col gap-4 pt-2">
                                {!['heading', 'greeting_heading', 'divider', 'spacer'].includes(widget.type) && (
                                    <fieldset className="flex flex-col gap-2">
                                        <legend className="text-sm font-medium">{tDash('border')}</legend>
                                        <div className="grid grid-cols-2 gap-2">
                                            {([true, false] as const).map((showBorder) => (
                                                <button
                                                    key={String(showBorder)}
                                                    type="button"
                                                    aria-pressed={(widget.show_border !== false) === showBorder}
                                                    onClick={() => change(widget.id, { show_border: showBorder })}
                                                    className={`grid gap-2 rounded-lg border p-2 text-left text-xs transition-colors focus-visible:outline-2 focus-visible:outline-ring ${(widget.show_border !== false) === showBorder ? 'border-primary bg-accent ring-1 ring-primary' : 'border-border hover:bg-accent'}`}
                                                >
                                                    <span
                                                        aria-hidden="true"
                                                        className="flex h-16 items-center rounded border bg-background p-2"
                                                    >
                                                        <span
                                                            className={`flex h-full w-full flex-col gap-1.5 rounded-sm p-1.5 ${showBorder ? 'border border-muted-foreground/40' : ''}`}
                                                        >
                                                            <span className="h-1.5 w-2/5 rounded bg-muted-foreground/50" />
                                                            <span className="h-1 w-full rounded bg-muted-foreground/25" />
                                                            <span className="h-1 w-3/4 rounded bg-muted-foreground/25" />
                                                        </span>
                                                    </span>
                                                    {showBorder ? tDash('withBorder') : tDash('noBorder')}
                                                </button>
                                            ))}
                                        </div>
                                    </fieldset>
                                )}
                                {widget.type !== 'heading' && widget.type !== 'greeting_heading' && (
                                    <div className="flex items-center justify-between gap-3">
                                        <label htmlFor="dashboard-widget-show-title" className="text-sm font-medium">
                                            {tDash('showHeading')}
                                        </label>
                                        <Switch
                                            id="dashboard-widget-show-title"
                                            checked={
                                                widget.show_title ??
                                                workspaceWidgetHeaders[widget.type].visible !== false
                                            }
                                            onCheckedChange={(checked) => change(widget.id, { show_title: checked })}
                                        />
                                    </div>
                                )}
                                {widget.type === 'greeting_heading' && (
                                    <div className="flex items-center justify-between gap-3">
                                        <label htmlFor="dashboard-greeting-name" className="text-sm font-medium">
                                            {tDash('showName')}
                                        </label>
                                        <Switch
                                            id="dashboard-greeting-name"
                                            checked={widget.greeting?.show_name ?? true}
                                            onCheckedChange={(checked) =>
                                                change(widget.id, { greeting: { show_name: checked } })
                                            }
                                        />
                                    </div>
                                )}
                                {widget.type !== 'greeting_heading' && (
                                    <label htmlFor="dashboard-widget-title" className="block space-y-1 text-sm">
                                        <span>{tDash('heading')}</span>
                                        <Input
                                            id="dashboard-widget-title"
                                            maxLength={255}
                                            value={widget.title ?? ''}
                                            placeholder={
                                                workspaceWidgetHeaders[widget.type].getTitle?.(
                                                    dashboardCollections.find(
                                                        (collection) => collection.id === widget.collection_id,
                                                    )?.name,
                                                ) ?? workspaceWidgetHeaders[widget.type].defaultTitle
                                            }
                                            onChange={(event) => change(widget.id, { title: event.target.value })}
                                        />
                                    </label>
                                )}
                                {widget.show_border !== false &&
                                    !['heading', 'greeting_heading', 'divider', 'spacer'].includes(widget.type) && (
                                        <div className="space-y-1 text-sm">
                                            <span>{tDash('icon')}</span>
                                            <div className="flex flex-wrap gap-2">
                                                <Button type="button" variant="outline" onClick={onSelectIcon}>
                                                    <WidgetIcon
                                                        widget={widget}
                                                        icon={workspaceWidgetHeaders[widget.type].icon}
                                                    />{' '}
                                                    {tDash('chooseIcon')}
                                                </Button>
                                                {widget.icon && (
                                                    <Button
                                                        type="button"
                                                        variant="ghost"
                                                        onClick={() =>
                                                            change(widget.id, { icon: null, icon_type: null })
                                                        }
                                                    >
                                                        {tDash('defaultIcon')}
                                                    </Button>
                                                )}
                                            </div>
                                        </div>
                                    )}
                            </div>
                        </InspectorSection>
                        {[
                            'text',
                            'bible',
                            'weather',
                            'bookmarks',
                            'countdown',
                            'article',
                            'collection_table',
                            'metric',
                            'map',
                            'chart',
                        ].includes(widget.type) && (
                            <InspectorSection
                                title={workspaceWidgetHeaders[widget.type].defaultTitle}
                                icon={<SlidersHorizontal />}
                            >
                                <div className="flex flex-col gap-4 pt-2">
                                    {widget.type === 'text' && <TextWidget widget={widget} editing change={change} />}
                                    {widget.type === 'bible' && (
                                        <BibleSettings key={widget.id} widget={widget} change={change} />
                                    )}
                                    {widget.type === 'weather' && (
                                        <WeatherSettings key={widget.id} widget={widget} change={change} />
                                    )}
                                    {widget.type === 'bookmarks' && (
                                        <BookmarksSettings key={widget.id} widget={widget} change={change} />
                                    )}
                                    {widget.type === 'countdown' && (
                                        <CountdownSettings
                                            key={widget.id}
                                            widget={widget}
                                            collections={dashboardCollections}
                                            tables={dashboardTables}
                                            change={change}
                                        />
                                    )}
                                    {widget.type === 'article' && (
                                        <ArticleWidget
                                            widget={widget}
                                            editing
                                            articles={dashboardArticles}
                                            navigation={articles}
                                            workspace={workspace}
                                            change={change}
                                        />
                                    )}
                                    {widget.type === 'collection_table' && (
                                        <CollectionTableWidget
                                            widget={widget}
                                            editing
                                            dashboardCollections={dashboardCollections}
                                            dashboardTables={dashboardTables}
                                            change={change}
                                            workspace={workspace}
                                        />
                                    )}
                                    {widget.type === 'metric' && (
                                        <MetricSettings
                                            key={widget.id}
                                            widget={widget}
                                            collections={dashboardCollections}
                                            table={dashboardTables[String(widget.collection_id)]}
                                            change={change}
                                        />
                                    )}
                                    {widget.type === 'map' && (
                                        <MapSettings
                                            widget={widget}
                                            collections={dashboardCollections}
                                            table={dashboardTables[String(widget.collection_id)]}
                                            change={change}
                                        />
                                    )}
                                    {widget.type === 'chart' && (
                                        <CollectionChartEditor
                                            key={widget.id}
                                            collections={dashboardCollections}
                                            collectionId={widget.collection_id ?? null}
                                            table={dashboardTables[String(widget.collection_id)]}
                                            settings={widget.chart ?? defaultChartSettings}
                                            loadError={previewFailed}
                                            onChange={(collection_id, chart) =>
                                                change(widget.id, { collection_id, chart })
                                            }
                                        />
                                    )}
                                </div>
                            </InspectorSection>
                        )}
                    </>
                )}
            </TabsContent>
        </Tabs>
    );
}

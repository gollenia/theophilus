import { Head, router } from '@inertiajs/react';
import {
    CalendarDays,
    ChartGantt,
    Columns3,
    LayoutDashboard,
    LayoutGrid,
    List,
    ListChecks,
    ListTree,
    Map as MapIcon,
    Plus,
    RefreshCw,
    Table2,
    TriangleAlert,
} from 'lucide-react';
import { lazy, Suspense, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useAvailableTemplates } from '@/components/article/useAvailableTemplates';
import { useDocumentFavicon } from '@/components/article/useDocumentFavicon';
import { usePageCatalogs } from '@/components/catalogs/useCatalogIndex';
import { TagProvider } from '@/components/tags/tags';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { InspectorSection } from '@/components/ui/inspector-section';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { AddCollectionView } from '@/components/views/AddCollectionView';
import { CollectionBoardView } from '@/components/views/board/CollectionBoardView';
import { CollectionFilterPopover } from '@/components/views/CollectionFilterPopover';
import { CollectionIconSelector } from '@/components/views/CollectionIconSelector';
import { CollectionMatchingView } from '@/components/views/CollectionMatchingView';
import { CollectionTitleSearch } from '@/components/views/CollectionTitleSearch';
import { CollectionViewTab } from '@/components/views/CollectionViewTab';
import { CollectionCardView } from '@/components/views/cards/CollectionCardView';
import { filterEntriesByTitle } from '@/components/views/filterCollectionTitles';
import type { MatchingView } from '@/components/views/matching';
import { CollectionSmartFill } from '@/components/views/table/CollectionSmartFill';
import { CollectionTableView, type CollectionTableViewHandle } from '@/components/views/table/CollectionTableView';
import { jsonRequest } from '@/components/views/table/propertyValueApi';
import type { CollectionEntry, CollectionProperty, SortRule } from '@/components/views/table/types';
import type { TableViewColumns } from '@/components/views/table/useColumnWidths';
import { CollectionTimelineView } from '@/components/views/timeline/CollectionTimelineView';
import { useCollectionRealtime } from '@/components/views/use-collection-realtime';
import { useCollectionFilters, useFilteredEntries } from '@/components/views/useCollectionFilters';
import {
    availableViewPresentation,
    readViewPresentation,
    saveViewPresentation,
    type ViewPresentation,
    viewTabTitle,
} from '@/components/views/viewPresentation';
import { ConnectionIndicator } from '@/components/workspace/ConnectionIndicator';
import { PagePicker } from '@/components/workspace/PagePicker';
import { type ArticleTreeItem, WorkspaceShell, type WorkspaceSummary } from '@/components/workspace/WorkspaceShell';
import { update as updateCollection } from '@/routes/collections';
import { store as storeEntry } from '@/routes/collections/entries';
import { show as showCollectionIcon } from '@/routes/collections/icon';
import {
    destroy as destroyView,
    rename as renameView,
    store as storeView,
    icon as updateViewIcon,
} from '@/routes/collections/view';

const CollectionDashboardView = lazy(() => import('@/components/views/CollectionDashboardView'));
const CollectionMapView = lazy(() => import('@/components/views/map/CollectionMapView'));
const CollectionCalendarView = lazy(() => import('@/components/views/calendar/CollectionCalendarView'));
const CollectionGanttView = lazy(() => import('@/components/views/gantt/CollectionGanttView'));

interface Collection {
    id: number;
    name: string;
    description?: string | null;
    icon?: string | null;
    icon_type?: string | null;
    icon_color?: string | null;
    updated_at?: string | null;
    default_template_id: number | null;
}

import { bindCatalogs, type Catalogs } from '@/components/catalogs/catalog';

interface CollectionShowProps {
    catalogs: Catalogs;
    workspace: WorkspaceSummary;
    workspaces: WorkspaceSummary[];
    articles: ArticleTreeItem[];
    collection: Collection;
    entries: CollectionEntry[];
    properties: CollectionProperty[];
    formulaProperties: CollectionProperty[];
    cardProperties: CollectionProperty[];
    availableViews: ViewPresentation[];
    viewNames: Partial<Record<ViewPresentation, string>>;
    viewIcons: Partial<Record<ViewPresentation, { icon: string | null; icon_type: 'emoji' | 'lucide' | null }>>;
    mapView: { settings: { property_id?: number } | null } | null;
    calendarView: { settings: { property_id?: number } | null } | null;
    matchingView: MatchingView | null;
    ganttView: { settings: { start_property_id?: number; end_property_id?: number } | null } | null;
    timelineView: { settings: { property_id?: number } | null } | null;
    boardView: { settings: { property_id?: number; order?: number[] } | null } | null;
    view: TableViewColumns & { query_definition: { sorts?: SortRule[] } | null };
}

export default function CollectionShow(props: CollectionShowProps) {
    const { properties, cardProperties, formulaProperties } = props;
    const catalogs = usePageCatalogs(props.catalogs, cardProperties, props.entries);
    const bound = useMemo(
        () => ({
            properties: bindCatalogs(properties, catalogs),
            cardProperties: bindCatalogs(cardProperties, catalogs),
            formulaProperties: bindCatalogs(formulaProperties, catalogs),
        }),
        [catalogs, properties, cardProperties, formulaProperties],
    );
    return (
        <TagProvider key={`${props.workspace.slug}:${props.collection.id}`} active workspaceId={props.workspace.id}>
            <CollectionShowContent {...props} {...bound} catalogs={catalogs} />
        </TagProvider>
    );
}

function CollectionShowContent({
    articles,
    collection,
    entries,
    properties,
    formulaProperties,
    cardProperties,
    availableViews,
    viewNames,
    viewIcons,
    boardView,
    timelineView,
    mapView,
    calendarView,
    matchingView,
    catalogs,
    ganttView,
    view,
    workspace,
    workspaces,
}: CollectionShowProps) {
    const { t: tView } = useTranslation('collections');

    useDocumentFavicon(collection, showCollectionIcon.url({ workspace, collection }), 'collection');
    const [conflictProperty, setConflictProperty] = useState<string | null>(null);
    const [confirmReload, setConfirmReload] = useState(false);
    const hasConflict = conflictProperty !== null;
    const disconnected = useCollectionRealtime(collection.id, hasConflict);
    const storageKey = `collection-presentation:${workspace.slug}:${collection.id}`;
    const [presentation, setCurrentPresentation] = useState<ViewPresentation>(() => {
        try {
            return readViewPresentation(window.localStorage, storageKey);
        } catch {
            return 'table';
        }
    });
    function setPresentation(next: ViewPresentation) {
        setCurrentPresentation(next);
        try {
            saveViewPresentation(window.localStorage, storageKey, next);
        } catch {
            /* Keep the selection for the current visit. */
        }
    }
    const [dashboardInspector, setDashboardInspector] = useState<HTMLDivElement | null>(null);
    const [propertyTarget, setPropertyTarget] = useState<HTMLDivElement | null>(null);
    const [inspectorTab, setInspectorTab] = useState('collection');
    const [inspectorRequest, requestInspector] = useState(0);
    const [toolbarTarget, setToolbarTarget] = useState<HTMLDivElement | null>(null);
    const [searchQuery, setSearchQuery] = useState('');
    const activePresentation = availableViewPresentation(presentation, availableViews);
    const extraFilters = !['table', 'cards', 'list', 'dashboard'].includes(activePresentation);
    const [filters, setFilters] = useCollectionFilters(
        `collection-filters:${workspace.slug}:${collection.id}:${activePresentation}`,
    );
    const filteredEntries = useFilteredEntries(entries, cardProperties, extraFilters ? filters : undefined);
    const searchedEntries = useMemo(
        () => filterEntriesByTitle(filteredEntries, searchQuery, tView('unnamed')),
        [filteredEntries, searchQuery, tView],
    );
    const creatingEntry = useRef(false);
    const [creating, setCreating] = useState(false);
    const [entryError, setEntryError] = useState('');
    const tableRef = useRef<CollectionTableViewHandle>(null);
    const [savingTemplate, setSavingTemplate] = useState(false);
    const [templateError, setTemplateError] = useState('');
    const templates = useAvailableTemplates(collection.id);
    function updateDefaultTemplate(value: string | null) {
        if (value === null) return;
        setTemplateError('');
        setSavingTemplate(true);
        router.put(
            updateCollection.url({ workspace, collection }),
            { default_template_id: value === 'none' ? null : Number(value) },
            {
                preserveScroll: true,
                onError: () => setTemplateError(tView('templateFailed')),
                onFinish: () => setSavingTemplate(false),
            },
        );
    }
    function createAndOpenEntry() {
        if (creatingEntry.current) return;
        creatingEntry.current = true;
        setCreating(true);
        setEntryError('');
        router.post(
            storeEntry.url({ workspace, collection }),
            { open_after_create: true, template_id: collection.default_template_id ?? null },
            {
                onError: () => setEntryError(tView('createEntryFailed')),
                onFinish: () => {
                    creatingEntry.current = false;
                    setCreating(false);
                },
            },
        );
    }
    const [addingView, setAddingView] = useState(false);
    const [viewError, setViewError] = useState('');
    const hasCards = availableViews.includes('cards');
    const hasBoard = availableViews.includes('board');
    const hasTimeline = availableViews.includes('timeline');
    const hasMap = availableViews.includes('map');
    const hasCalendar = availableViews.includes('calendar');
    const hasGantt = availableViews.includes('gantt');

    async function addView(type: Exclude<ViewPresentation, 'table'>) {
        if (addingView) return;
        setAddingView(true);
        setViewError('');
        try {
            await jsonRequest(storeView.url({ workspace, collection }), { presentation_type: type }, 'POST');
            router.reload({
                only: [
                    'availableViews',
                    'viewNames',
                    'viewIcons',
                    'entries',
                    'boardView',
                    'timelineView',
                    'mapView',
                    'calendarView',
                    'ganttView',
                    'matchingView',
                ],
                onSuccess: () => setPresentation(type),
            });
        } catch {
            setViewError(tView('addViewFailed'));
        } finally {
            setAddingView(false);
        }
    }
    async function renamePresentation(type: ViewPresentation, name: string) {
        await jsonRequest(renameView.url({ workspace, collection }), { presentation_type: type, name }, 'PATCH');
        router.reload({ only: ['viewNames'] });
    }
    async function changeViewIcon(type: ViewPresentation, iconType: 'emoji' | 'lucide', icon: string) {
        await jsonRequest(
            updateViewIcon.url({ workspace, collection }),
            { presentation_type: type, icon_type: iconType, icon },
            'PATCH',
        );
        router.reload({ only: ['viewIcons'] });
    }
    async function deleteView(type: ViewPresentation) {
        await jsonRequest(destroyView.url({ workspace, collection }), { presentation_type: type }, 'DELETE');
        if (type === activePresentation) setPresentation('table');
        router.reload({
            only: [
                'availableViews',
                'viewNames',
                'viewIcons',
                'entries',
                'boardView',
                'timelineView',
                'mapView',
                'calendarView',
                'ganttView',
                'matchingView',
            ],
        });
    }
    const canEditViews = workspace.role === 'owner' || workspace.role === 'editor';
    const tabs = [
        { type: 'table', icon: Table2, fallback: tView('table') },
        { type: 'matching', icon: ListChecks, fallback: tView('matching') },
        { type: 'dashboard', icon: LayoutDashboard, fallback: tView('dashboard') },
        { type: 'list', icon: List, fallback: tView('list') },
        { type: 'cards', icon: LayoutGrid, fallback: tView('cards') },
        { type: 'board', icon: Columns3, fallback: tView('board') },
        { type: 'timeline', icon: ListTree, fallback: tView('timeline') },
        { type: 'map', icon: MapIcon, fallback: tView('map') },
        { type: 'calendar', icon: CalendarDays, fallback: tView('calendar') },
        { type: 'gantt', icon: ChartGantt, fallback: tView('gantt') },
    ] as const;
    const collectionPanel = (
        <InspectorSection title={tView('collection')} icon={<ListTree />}>
            <p className="mt-2 text-sm text-muted-foreground">{collection.name}</p>
            {collection.description && <p className="mt-2 text-sm">{collection.description}</p>}
            {canEditViews && (
                <div className="mt-5 space-y-2">
                    <label htmlFor="collection-template" className="text-sm font-medium">
                        {tView('defaultTemplate')}
                    </label>
                    <PagePicker
                        id="collection-template"
                        label={tView('defaultTemplate')}
                        searchPlaceholder={tView('findTemplates')}
                        value={collection.default_template_id?.toString() ?? 'none'}
                        options={[
                            { value: 'none', label: tView('noTemplate') },
                            ...templates.map((template) => ({
                                value: String(template.id),
                                label: template.title || tView('unnamed'),
                            })),
                        ]}
                        onChange={updateDefaultTemplate}
                        disabled={savingTemplate}
                    />
                    <p className="text-xs text-muted-foreground">{tView('templateHint')}</p>
                    {templateError && (
                        <p role="alert" className="text-sm text-destructive">
                            {templateError}
                        </p>
                    )}
                </div>
            )}
        </InspectorSection>
    );
    return (
        <>
            <Head title={collection.name} />
            {hasConflict && confirmReload && (
                <ConfirmDialog
                    title={tView('refreshCollection')}
                    description={tView('discardConflict')}
                    confirmLabel={tView('refresh')}
                    onCancel={() => setConfirmReload(false)}
                    onConfirm={() => window.location.reload()}
                />
            )}
            <WorkspaceShell
                statusIndicator={<ConnectionIndicator disconnected={disconnected} />}
                inspectorOpenRequest={inspectorRequest}
                inspector={
                    activePresentation === 'dashboard' || (activePresentation === 'matching' && canEditViews) ? (
                        <div ref={setDashboardInspector} />
                    ) : canEditViews && activePresentation === 'table' ? (
                        <Tabs
                            value={inspectorTab}
                            onValueChange={(tab) => {
                                if (tab) setInspectorTab(tab);
                            }}
                        >
                            <TabsList variant="inspector">
                                <TabsTrigger value="collection">{tView('repeater.collectionTab')}</TabsTrigger>
                                <TabsTrigger value="property">{tView('property')}</TabsTrigger>
                            </TabsList>
                            <TabsContent value="collection" keepMounted>
                                {collectionPanel}
                            </TabsContent>
                            <TabsContent value="property" keepMounted className="min-w-0">
                                <div ref={setPropertyTarget} />
                            </TabsContent>
                        </Tabs>
                    ) : (
                        collectionPanel
                    )
                }
                activeCollectionId={collection.id}
                activeArticleTitle={collection.name}
                articles={articles}
                workspace={workspace}
                workspaces={workspaces}
            >
                <section className="w-full px-10 py-12">
                    <div className="flex items-center gap-3">
                        <CollectionIconSelector collection={collection} workspace={workspace} canEdit={canEditViews} />
                        <h1 className="min-w-0 text-2xl font-semibold tracking-tight break-words">{collection.name}</h1>
                    </div>
                    {collection.description && <p className="mt-3 text-muted-foreground">{collection.description}</p>}
                    <div className="mt-8 space-y-4">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            {/* biome-ignore lint/a11y/useSemanticElements: These view actions are not form fields. */}
                            <div
                                className="flex flex-wrap items-center gap-1"
                                role="group"
                                aria-label={tView('chooseView')}
                            >
                                {tabs
                                    .filter(({ type }) => type === 'table' || availableViews.includes(type))
                                    .map(({ type, icon, fallback }) => (
                                        <CollectionViewTab
                                            key={type}
                                            presentation={type}
                                            name={viewTabTitle(type, viewNames[type], fallback)}
                                            icon={icon}
                                            customIcon={viewIcons[type]}
                                            active={activePresentation === type}
                                            canEdit={canEditViews}
                                            onSelect={() => setPresentation(type)}
                                            onRename={(name) => renamePresentation(type, name)}
                                            onIconChange={(iconType, icon) => changeViewIcon(type, iconType, icon)}
                                            onDelete={() => deleteView(type)}
                                        />
                                    ))}
                                {(workspace.role === 'owner' || workspace.role === 'editor') && (
                                    <AddCollectionView
                                        hasMatching={availableViews.includes('matching')}
                                        onAddMatching={() => void addView('matching')}
                                        hasDashboard={availableViews.includes('dashboard')}
                                        onAddDashboard={() => void addView('dashboard')}
                                        hasList={availableViews.includes('list')}
                                        onAddList={() => void addView('list')}
                                        hasGantt={hasGantt}
                                        onAddGantt={() => void addView('gantt')}
                                        hasCalendar={hasCalendar}
                                        onAddCalendar={() => void addView('calendar')}
                                        hasMap={hasMap}
                                        onAddMap={() => void addView('map')}
                                        hasTimeline={hasTimeline}
                                        onAddTimeline={() => void addView('timeline')}
                                        hasBoard={hasBoard}
                                        onAddBoard={() => void addView('board')}
                                        hasCards={hasCards}
                                        pending={addingView}
                                        onAddCards={() => void addView('cards')}
                                    />
                                )}
                            </div>
                            {hasConflict && (
                                <div
                                    role="status"
                                    className="flex min-w-0 max-w-full items-center gap-2 rounded-md bg-amber-500/10 pl-2 text-xs text-amber-900 dark:text-amber-200"
                                >
                                    <TriangleAlert className="size-4 shrink-0" aria-hidden="true" />
                                    <span className="min-w-0 wrap-anywhere py-1">
                                        {tView('conflict', { property: conflictProperty })}
                                    </span>
                                    <Button
                                        type="button"
                                        size="sm"
                                        variant="ghost"
                                        onClick={() => setConfirmReload(true)}
                                    >
                                        <RefreshCw aria-hidden="true" />
                                        {tView('refresh')}
                                    </Button>
                                </div>
                            )}
                            <div className="ml-auto flex items-center gap-2">
                                {/* biome-ignore lint/a11y/useSemanticElements: This portal hosts view action buttons, not form fields. */}
                                <div
                                    ref={setToolbarTarget}
                                    className="flex flex-wrap items-center gap-1"
                                    role="group"
                                    aria-label={tView('viewSettings')}
                                />
                                {extraFilters && (
                                    <CollectionFilterPopover
                                        entries={entries}
                                        properties={cardProperties}
                                        titleColumnName={view.settings?.title_column_name}
                                        filters={filters}
                                        onChange={setFilters}
                                    />
                                )}
                                {activePresentation !== 'dashboard' && (
                                    <CollectionTitleSearch value={searchQuery} onChange={setSearchQuery} />
                                )}
                                {canEditViews && activePresentation === 'table' && (
                                    <CollectionSmartFill
                                        workspace={workspace}
                                        collection={collection}
                                        entries={searchedEntries}
                                        properties={properties}
                                    />
                                )}
                                {canEditViews && activePresentation !== 'dashboard' && (
                                    <Button
                                        type="button"
                                        size="sm"
                                        onClick={() =>
                                            activePresentation === 'table'
                                                ? tableRef.current?.createEntry()
                                                : createAndOpenEntry()
                                        }
                                        disabled={creating}
                                    >
                                        <Plus />
                                        {tView('new')}
                                    </Button>
                                )}
                            </div>
                        </div>
                        {entryError && (
                            <p role="alert" className="text-sm text-destructive">
                                {entryError}
                            </p>
                        )}
                        {viewError && (
                            <p role="alert" className="text-sm text-red-600">
                                {viewError}
                            </p>
                        )}
                        {activePresentation === 'table' ? (
                            <CollectionTableView
                                ref={tableRef}
                                propertyTarget={canEditViews ? propertyTarget : null}
                                openPropertyInspector={() => {
                                    setInspectorTab('property');
                                    requestInspector((n) => n + 1);
                                }}
                                onCellConflict={setConflictProperty}
                                onCreateStarted={() => setSearchQuery('')}
                                toolbarTarget={toolbarTarget}
                                searchQuery={searchQuery}
                                formulaProperties={formulaProperties}
                                collection={collection}
                                entries={entries}
                                properties={properties}
                                view={view}
                                workspace={workspace}
                            />
                        ) : activePresentation === 'matching' ? (
                            matchingView?.view && (
                                <CollectionMatchingView
                                    editable={canEditViews}
                                    data={matchingView}
                                    properties={cardProperties}
                                    entries={searchedEntries}
                                    catalogs={catalogs}
                                    workspace={workspace}
                                    collection={collection}
                                    inspector={dashboardInspector}
                                    toolbar={toolbarTarget}
                                    openInspector={() => requestInspector((v) => v + 1)}
                                />
                            )
                        ) : activePresentation === 'dashboard' ? (
                            <Suspense fallback={<p role="status">{tView('loadingDashboard')}</p>}>
                                <CollectionDashboardView
                                    workspace={workspace}
                                    workspaces={workspaces}
                                    articles={articles}
                                    collection={collection}
                                    inspector={dashboardInspector}
                                    toolbar={toolbarTarget}
                                    openInspector={() => requestInspector((value) => value + 1)}
                                />
                            </Suspense>
                        ) : activePresentation === 'board' ? (
                            <CollectionBoardView
                                toolbarTarget={toolbarTarget}
                                searchActive={searchQuery.trim() !== '' || filters.rules.length > 0}
                                workspace={workspace}
                                collection={collection}
                                entries={searchedEntries}
                                properties={cardProperties}
                                board={boardView}
                            />
                        ) : activePresentation === 'timeline' ? (
                            <CollectionTimelineView
                                toolbarTarget={toolbarTarget}
                                workspace={workspace}
                                collection={collection}
                                entries={searchedEntries}
                                properties={cardProperties}
                                timeline={timelineView}
                            />
                        ) : activePresentation === 'gantt' ? (
                            <Suspense
                                fallback={<p className="text-sm text-muted-foreground">{tView('loadingGantt')}</p>}
                            >
                                <CollectionGanttView
                                    toolbarTarget={toolbarTarget}
                                    workspace={workspace}
                                    collection={collection}
                                    entries={searchedEntries}
                                    properties={cardProperties}
                                    ganttView={ganttView}
                                />
                            </Suspense>
                        ) : activePresentation === 'calendar' ? (
                            <Suspense
                                fallback={<p className="text-sm text-muted-foreground">{tView('loadingCalendar')}</p>}
                            >
                                <CollectionCalendarView
                                    toolbarTarget={toolbarTarget}
                                    workspace={workspace}
                                    collection={collection}
                                    entries={searchedEntries}
                                    properties={cardProperties}
                                    calendarView={calendarView}
                                />
                            </Suspense>
                        ) : activePresentation === 'map' ? (
                            <Suspense fallback={<p className="text-sm text-muted-foreground">{tView('loadingMap')}</p>}>
                                <CollectionMapView
                                    toolbarTarget={toolbarTarget}
                                    workspace={workspace}
                                    collection={collection}
                                    entries={searchedEntries}
                                    properties={cardProperties}
                                    mapView={mapView}
                                />
                            </Suspense>
                        ) : (
                            <CollectionCardView
                                titleColumnName={view.settings?.title_column_name}
                                layout={activePresentation}
                                toolbarTarget={toolbarTarget}
                                searchQuery={searchQuery}
                                key={`${workspace.slug}:${collection.id}:${activePresentation}`}
                                collection={collection}
                                entries={entries}
                                properties={cardProperties}
                                workspace={workspace}
                            />
                        )}
                    </div>
                </section>
            </WorkspaceShell>
        </>
    );
}

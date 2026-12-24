import { router } from '@inertiajs/react';
import { ChevronRight, Plus } from 'lucide-react';
import { type Ref, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { IconSelector } from '@/components/iconSelector/IconSelector';
import { Button } from '@/components/ui/button';
import { InspectorSection } from '@/components/ui/inspector-section';
import { isCollectionDirty, markCollectionDirty } from '@/lib/realtime';
import { update as updateArticle } from '@/routes/articles';
import {
    destroy as destroyEntry,
    duplicate as duplicateEntry,
    store as storeEntry,
} from '@/routes/collections/entries';
import {
    deletion as deletionProperty,
    destroy as destroyProperty,
    store as storeProperty,
    update as updateProperty,
} from '@/routes/collections/properties';
import { update as updatePropertyIcon } from '@/routes/collections/properties/icon';
import { update as updateView } from '@/routes/collections/view';
import { show as showPublicArticle } from '@/routes/public-articles';
import { CollectionFilterPopover } from '../CollectionFilterPopover';
import { filterCollectionEntries } from '../collectionFilters';
import { filterEntriesByTitle } from '../filterCollectionTitles';
import { useCollectionFilters } from '../useCollectionFilters';
import { ViewToolbarSlot } from '../ViewToolbarSlot';
import { AddPropertyForm } from './AddPropertyForm';
import { CollectionTableGrid } from './CollectionTableGrid';
import { computedPropertyTypes } from './computedProperty';
import { DeleteEntryDialog } from './DeleteEntryDialog';
import { DeletePropertyDialog } from './DeletePropertyDialog';
import { EditPropertyForm, type PropertyUpdate } from './EditPropertyForm';
import { previewResults } from './formulaPreview';
import { propertyTypes } from './propertyTypes';
import {
    createPropertyOption,
    csrfHeaders,
    jsonRequest,
    RequestError,
    savePropertyLocation,
    savePropertyRelations,
    savePropertyValue,
} from './propertyValueApi';
import { SortRulesPopover } from './SortRulesPopover';
import type { CollectionEntry, CollectionProperty, PropertyValue, SortRule } from './types';
import { type TableViewColumns, useColumnWidths } from './useColumnWidths';

interface Props {
    ref?: Ref<CollectionTableViewHandle>;
    onCreateStarted: () => void;
    propertyTarget: HTMLElement | null;
    openPropertyInspector: () => void;
    toolbarTarget: HTMLElement | null;
    searchQuery: string;
    formulaProperties: CollectionProperty[];
    collection: { id: number; default_template_id?: number | null };
    workspace: { slug: string; role?: string | null };
    entries: CollectionEntry[];
    properties: CollectionProperty[];
    view: TableViewColumns & { query_definition: { sorts?: SortRule[] } | null };
}

export interface CollectionTableViewHandle {
    createEntry: () => void;
}

export function CollectionTableView({
    ref,
    onCreateStarted,
    propertyTarget,
    openPropertyInspector,
    toolbarTarget,
    searchQuery,
    formulaProperties,
    collection,
    workspace,
    entries: initialEntries,
    properties: initialProperties,
    view,
}: Props) {
    const { t: tView } = useTranslation('collections');

    const [propertyToDelete, setPropertyToDelete] = useState<CollectionProperty | null>(null);
    const [dependentFormulas, setDependentFormulas] = useState<{ id: number; name: string }[] | null>(null);
    const [deletePropertyError, setDeletePropertyError] = useState('');
    const [deletingProperty, setDeletingProperty] = useState(false);
    const [iconEntry, setIconEntry] = useState<CollectionEntry | null>(null);
    const [entryToDelete, setEntryToDelete] = useState<CollectionEntry | null>(null);
    const [isDeleting, setIsDeleting] = useState(false);
    const creatingEntry = useRef(false);
    const duplicatingEntry = useRef(false);
    const [newEntryId, setNewEntryId] = useState<number | null>(null);
    const [pinnedEntryId, setPinnedEntryId] = useState<number | null>(null);
    const [formulaError, setFormulaError] = useState<string | null>(null);
    const [entries, setEntries] = useState(initialEntries);
    const [properties, setProperties] = useState(initialProperties);
    const [filters, setFilters] = useCollectionFilters(`collection-filters:${workspace.slug}:${collection.id}:table`);
    const [sorts, setSorts] = useState<SortRule[]>(view.query_definition?.sorts ?? []);
    const [sorting, setSorting] = useState(false);
    const sortingRef = useRef(false);
    const [action, setAction] = useState<
        | { kind: 'edit'; property: CollectionProperty }
        | { kind: 'add'; insert_relative_to: number; insert_side: 'left' | 'right' }
        | null
    >(null);
    function closeProperty() {
        setFormulaError(null);
        setAction(null);
    }
    function editProperty(property: CollectionProperty) {
        setFormulaError(null);
        setAction({ kind: 'edit', property });
        openPropertyInspector();
    }
    const [error, setError] = useState<string | null>(null);
    const { widths: columnWidths, resize: resizeColumn } = useColumnWidths(
        view,
        workspace,
        collection,
        workspace.role === 'owner' || workspace.role === 'editor',
        () => setError(tView('widthFailed')),
    );
    useEffect(() => setEntries(initialEntries), [initialEntries]);
    useEffect(() => setProperties(initialProperties), [initialProperties]);
    useEffect(() => setSorts(view.query_definition?.sorts ?? []), [view.query_definition]);

    const refreshState = useRef({ pending: 0, cells: new Set<string>(), reloading: false });
    function refreshEntries(): void {
        const state = refreshState.current;
        if (state.pending > 0 || state.reloading || !state.cells.size || isCollectionDirty(collection.id)) return;
        const headers: Record<string, string> =
            state.cells.size <= 100 ? { 'X-Collection-Cells': [...state.cells].join(',') } : {};
        state.cells.clear();
        state.reloading = true;
        router.reload({
            only: ['entries'],
            headers,
            onFinish: () => {
                state.reloading = false;
                refreshEntries();
            },
        });
    }
    async function saveAndRefresh<T>(
        entry: CollectionEntry,
        property: CollectionProperty,
        action: () => Promise<T>,
    ): Promise<T> {
        const state = refreshState.current;
        state.pending++;
        try {
            const result = await action();
            state.cells.add(`${entry.id}:${property.id}`);
            return result;
        } catch (error) {
            if (error instanceof RequestError && error.status === 409) markCollectionDirty(collection.id);
            throw error;
        } finally {
            state.pending--;
            refreshEntries();
        }
    }
    function createEntry(): void {
        if (creatingEntry.current) return;
        creatingEntry.current = true;
        onCreateStarted();
        setError(null);
        const existingIds = new Set(entries.map((entry) => entry.id));
        router.post(
            storeEntry.url({ workspace, collection }),
            { template_id: collection.default_template_id ?? null },
            {
                preserveScroll: true,
                onError: () => setError(tView('createEntryFailed')),
                onSuccess: (page) => {
                    const newEntry = (page.props.entries as CollectionEntry[] | undefined)?.find(
                        (entry) => !existingIds.has(entry.id),
                    );
                    if (newEntry) {
                        setNewEntryId(newEntry.id);
                        setPinnedEntryId(newEntry.id);
                    }
                },
                onFinish: () => {
                    creatingEntry.current = false;
                },
            },
        );
    }
    useImperativeHandle(ref, () => ({ createEntry }));
    async function copyEntryLink(entry: CollectionEntry): Promise<void> {
        try {
            if (!entry.public_id) throw new Error('Public ID missing');
            const url = new URL(showPublicArticle.url(entry.public_id), window.location.origin);
            await navigator.clipboard.writeText(url.href);
        } catch {
            setError(tView('linkFailed'));
        }
    }
    function duplicateCollectionEntry(entry: CollectionEntry): void {
        if (duplicatingEntry.current) return;
        duplicatingEntry.current = true;
        setError(null);
        router.post(
            duplicateEntry.url({ workspace, collection, article: entry }),
            {},
            {
                preserveScroll: true,
                onError: (errors) => setError(errors.duplicate ?? tView('duplicateFailed')),
                onFinish: () => {
                    duplicatingEntry.current = false;
                },
            },
        );
    }
    async function deleteEntry(): Promise<void> {
        if (!entryToDelete || isDeleting) return;
        setIsDeleting(true);
        setError(null);
        try {
            const response = await fetch(destroyEntry.url({ workspace, collection, article: entryToDelete }), {
                method: 'DELETE',
                headers: csrfHeaders(),
            });
            if (!response.ok) throw new Error();
            setEntryToDelete(null);
            router.reload({ only: ['entries', 'articles'] });
        } catch {
            setEntryToDelete(null);
            setError(tView('entryDeleteFailed'));
        } finally {
            setIsDeleting(false);
        }
    }
    async function preparePropertyDeletion(property: CollectionProperty): Promise<void> {
        closeProperty();
        setPropertyToDelete(property);
        setDependentFormulas(null);
        setDeletePropertyError('');
        try {
            const response = await fetch(deletionProperty.url({ workspace, collection, property }), {
                headers: { Accept: 'application/json' },
            });
            if (!response.ok) throw new Error();
            const data = await response.json();
            setDependentFormulas(data.formulas);
        } catch {
            setDeletePropertyError(tView('loadDependenciesFailed'));
        }
    }
    async function deleteProperty(): Promise<void> {
        if (!propertyToDelete || !dependentFormulas || deletingProperty) return;
        setDeletingProperty(true);
        setDeletePropertyError('');
        try {
            const response = await fetch(destroyProperty.url({ workspace, collection, property: propertyToDelete }), {
                method: 'DELETE',
                headers: csrfHeaders(),
                body: JSON.stringify({ formula_ids: dependentFormulas.map((formula) => formula.id) }),
            });
            if (response.status === 409) {
                await preparePropertyDeletion(propertyToDelete);
                setDeletePropertyError(tView('dependenciesChanged'));
                return;
            }
            if (!response.ok) throw new Error();
            setPropertyToDelete(null);
            router.reload({ only: ['entries', 'properties', 'cardProperties', 'formulaProperties', 'view'] });
        } catch {
            setDeletePropertyError(tView('propertyDeleteFailed'));
        } finally {
            setDeletingProperty(false);
        }
    }
    function createProperty(data: {
        name: string;
        type: CollectionProperty['type'];
        options: string[];
        option_colors: (string | null)[];
        expression?: string;
        show_in_calendar?: boolean;
        decimal_places?: number;
        unit?: string | null;
    }): void {
        router.post(
            storeProperty.url({ workspace, collection }),
            {
                ...data,
                insert_relative_to: action?.kind === 'add' ? action.insert_relative_to : undefined,
                insert_side: action?.kind === 'add' ? action.insert_side : undefined,
            },
            {
                preserveScroll: true,
                onError: (errors) =>
                    setFormulaError(
                        errors.preview ??
                            errors.fields ??
                            Object.entries(errors).find(
                                ([key]) => key.startsWith('fields.') || key.startsWith('preview.'),
                            )?.[1] ??
                            errors.expression ??
                            errors.decimal_places ??
                            errors.unit ??
                            errors.name ??
                            errors.options ??
                            errors.insert_relative_to ??
                            errors.insert_side ??
                            tView('createPropertyFailed'),
                    ),
                onSuccess: () => {
                    closeProperty();
                },
            },
        );
    }
    async function saveTitle(entry: CollectionEntry, title: string): Promise<void> {
        if (title === entry.title) {
            setPinnedEntryId(null);
            return;
        }
        const previous = entries;
        setEntries((items) => items.map((item) => (item.id === entry.id ? { ...item, title } : item)));
        try {
            await jsonRequest(updateArticle.url({ workspace, article: entry }), { title });
            setPinnedEntryId(null);
        } catch {
            setEntries(previous);
            setError(tView('titleFailed'));
        }
    }
    function applyValue(entry: CollectionEntry, nextValue: PropertyValue) {
        setEntries((items) =>
            items.map((item) =>
                item.id === entry.id
                    ? {
                          ...item,
                          formula_results: { ...item.formula_results, ...previewResults(item, properties, nextValue) },
                          property_values: [
                              ...item.property_values.filter(
                                  (itemValue) => itemValue.property_id !== nextValue.property_id,
                              ),
                              nextValue,
                          ],
                      }
                    : item,
            ),
        );
    }
    async function saveValue(
        entry: CollectionEntry,
        property: CollectionProperty,
        value: string | number | boolean | null,
        optionId?: number | null,
        optionIds?: number[],
    ): Promise<void> {
        const previous = entries;
        const nextValue: PropertyValue = {
            property_id: property.id,
            value_user_id: property.type === 'person' ? (value as number | null) : null,
            person:
                property.type === 'person' ? (property.people?.find((person) => person.id === value) ?? null) : null,
            revision: entry.property_values.find((item) => item.property_id === property.id)?.revision ?? 0,
            value_text:
                property.type === 'text' ||
                property.type === 'email' ||
                property.type === 'url' ||
                property.type === 'bible_reference' ||
                property.type === 'historical_date'
                    ? (value as string | null)
                    : null,
            value_number:
                property.type === 'number' || property.type === 'rating' || property.type === 'duration'
                    ? (value as number | null)
                    : null,
            value_date: property.type === 'date' ? (value as string | null) : null,
            value_boolean: property.type === 'boolean' ? (value as boolean) : null,
            options:
                (property.type === 'select' || property.type === 'status') && optionId
                    ? property.options.filter((option) => option.id === optionId)
                    : property.type === 'multi_select'
                      ? property.options.filter((option) => optionIds?.includes(option.id))
                      : [],
        };
        applyValue(entry, nextValue);
        try {
            await saveAndRefresh(entry, property, () =>
                savePropertyValue({ workspace, collection }, entry, property, value, optionId, optionIds),
            );
        } catch (error) {
            if (error instanceof RequestError && error.status === 409) {
                setEntries((items) =>
                    items.map((item) =>
                        item.id === entry.id ? { ...item, formula_results: entry.formula_results } : item,
                    ),
                );
                markCollectionDirty(collection.id);
                setError(tView('cellConflict'));
            } else {
                setEntries(previous);
                setError(tView('cellFailed'));
            }
        }
    }
    async function createOption(
        property: CollectionProperty,
        label: string,
    ): Promise<import('./types').PropertyOption> {
        const option = await createPropertyOption({ workspace, collection }, property, label);
        setProperties((items) =>
            items.map((item) => (item.id === property.id ? { ...item, options: [...item.options, option] } : item)),
        );
        return option;
    }
    async function saveRelations(
        entry: CollectionEntry,
        property: CollectionProperty,
        articleIds: number[],
    ): Promise<void> {
        const previous = entries;
        setEntries((items) =>
            items.map((item) =>
                item.id !== entry.id
                    ? item
                    : {
                          ...item,
                          outgoing_relations: [
                              ...item.outgoing_relations.filter((relation) => relation.property_id !== property.id),
                              ...articleIds.map((id) => ({
                                  property_id: property.id,
                                  target_article_id: id,
                                  target_article:
                                      item.outgoing_relations.find((relation) => relation.target_article_id === id)
                                          ?.target_article ??
                                      (items.find((candidate) => candidate.id === id)
                                          ? { id, title: items.find((candidate) => candidate.id === id)?.title ?? '' }
                                          : { id, title: tView('page', { id }) }),
                              })),
                          ],
                      },
            ),
        );
        try {
            await saveAndRefresh(entry, property, () =>
                savePropertyRelations({ workspace, collection }, entry, property, articleIds),
            );
        } catch (error) {
            if (!(error instanceof RequestError && error.status === 409)) setEntries(previous);
            setError(error instanceof RequestError && error.status === 409 ? error.message : tView('linksFailed'));
        }
    }
    async function saveLocation(
        entry: CollectionEntry,
        property: CollectionProperty,
        location: import('./types').LocationValue | null,
    ): Promise<void> {
        const previous = entries;
        const current = entry.property_values.find((value) => value.property_id === property.id);
        const nextValue: PropertyValue = {
            property_id: property.id,
            revision: current?.revision ?? 0,
            value_text: location?.label ?? null,
            latitude: location?.latitude ?? null,
            longitude: location?.longitude ?? null,
            value_number: null,
            value_boolean: null,
            value_date: null,
            options: [],
        };
        setEntries((items) =>
            items.map((item) =>
                item.id !== entry.id
                    ? item
                    : {
                          ...item,
                          property_values: [
                              ...item.property_values.filter((value) => value.property_id !== property.id),
                              nextValue,
                          ],
                      },
            ),
        );
        try {
            await saveAndRefresh(entry, property, () =>
                savePropertyLocation({ workspace, collection }, entry, property, location),
            );
        } catch (error) {
            if (!(error instanceof RequestError && error.status === 409)) setEntries(previous);
            setError(error instanceof RequestError && error.status === 409 ? error.message : tView('placeFailed'));
        }
    }
    async function saveSorts(nextSorts: SortRule[]): Promise<void> {
        if (sortingRef.current) return;
        sortingRef.current = true;
        setSorting(true);
        const previous = sorts;
        setSorts(nextSorts);
        try {
            await jsonRequest(updateView.url({ workspace, collection }), { sorts: nextSorts });
            router.reload({
                only: ['entries', 'view'],
                onFinish: () => {
                    sortingRef.current = false;
                    setSorting(false);
                },
            });
        } catch {
            setSorts(previous);
            setError(tView('sortFailed'));
            sortingRef.current = false;
            setSorting(false);
        }
    }
    function sortColumn(propertyId: number): void {
        const current = sorts.find((sort) => sort.property_id === propertyId);
        void saveSorts([{ property_id: propertyId, direction: current?.direction === 'desc' ? 'asc' : 'desc' }]);
    }
    function sortColumnDirection(propertyId: number, direction: 'asc' | 'desc'): void {
        void saveSorts([{ property_id: propertyId, direction }]);
    }
    function insertProperty(propertyId: number, side: 'left' | 'right'): void {
        setAction({ kind: 'add', insert_relative_to: propertyId, insert_side: side });
        setFormulaError(null);
        openPropertyInspector();
    }
    async function reorderColumns(source: string, target: string): Promise<void> {
        const sourceId = Number(source.replace('property-', ''));
        const targetIndex = properties.findIndex((property) => property.id === Number(target.replace('property-', '')));
        if (targetIndex < 0) return;
        const next = [...properties];
        const from = next.findIndex((property) => property.id === sourceId);
        const [moved] = next.splice(from, 1);
        next.splice(targetIndex, 0, moved);
        const previous = properties;
        setProperties(next);
        try {
            await jsonRequest(updateView.url({ workspace, collection }), {
                columns: next.map((property) => property.id),
            });
        } catch {
            setProperties(previous);
            setError(tView('orderFailed'));
        }
    }
    async function savePropertyIcon(
        property: CollectionProperty,
        iconType: 'emoji' | 'lucide',
        icon: string,
    ): Promise<void> {
        const previous = properties;
        setProperties((items) =>
            items.map((item) =>
                item.id === property.id
                    ? { ...item, configuration: { ...item.configuration, icon_type: iconType, icon } }
                    : item,
            ),
        );
        try {
            await jsonRequest(updatePropertyIcon.url({ workspace, collection, property }), {
                icon_type: iconType,
                icon,
            });
        } catch {
            setProperties(previous);
            setError(tView('propertyIconFailed'));
        }
    }
    async function saveProperty(property: CollectionProperty, changes: PropertyUpdate): Promise<void> {
        if (property.id === 0) {
            closeProperty();
            return;
        }
        const previous = properties;
        setProperties((items) =>
            items.map((item) => (item.id === property.id ? { ...item, name: changes.name } : item)),
        );
        try {
            await jsonRequest(updateProperty.url({ workspace, collection, property }), changes, 'PATCH');
            closeProperty();
            router.reload({ only: ['entries', 'properties', 'cardProperties', 'formulaProperties'] });
        } catch (exception) {
            setProperties(previous);
            setFormulaError(exception instanceof Error ? exception.message : tView('propertyFailed'));
        }
    }

    const matchedEntries = filterEntriesByTitle(
        filterCollectionEntries(entries, properties, filters),
        searchQuery,
        tView('unnamed'),
    );
    const matchedIds = new Set(matchedEntries.map((entry) => entry.id));
    const visibleEntries =
        pinnedEntryId === null || searchQuery.trim() !== ''
            ? matchedEntries
            : entries.filter((entry) => entry.id === pinnedEntryId || matchedIds.has(entry.id));

    return (
        <div className="space-y-3">
            <ViewToolbarSlot target={toolbarTarget}>
                <SortRulesPopover
                    properties={[
                        { id: 0, name: tView('title'), type: 'text', options: [] },
                        ...properties.filter(
                            (property) => property.type !== 'formula' && !computedPropertyTypes.includes(property.type),
                        ),
                    ]}
                    sorts={sorts}
                    onChange={saveSorts}
                />
                <CollectionFilterPopover
                    properties={properties}
                    filters={filters}
                    onChange={(next) => {
                        setPinnedEntryId(null);
                        setFilters(next);
                    }}
                />
            </ViewToolbarSlot>
            {error && (
                <p
                    className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive"
                    role="alert"
                >
                    {error}
                </p>
            )}
            <CollectionTableGrid
                canEdit={workspace.role === 'owner' || workspace.role === 'editor'}
                sorts={sorts}
                sorting={sorting}
                onSort={sortColumn}
                onSortDirection={sortColumnDirection}
                onDeleteEntry={workspace.role === 'owner' ? setEntryToDelete : undefined}
                onFavoriteError={() => setError(tView('pinsFailed'))}
                onIconEntry={setIconEntry}
                onCopyEntry={(entry) => void copyEntryLink(entry)}
                onDuplicateEntry={duplicateCollectionEntry}
                onCreateEntry={createEntry}
                newEntryId={newEntryId}
                onNewEntryFocused={() => setNewEntryId(null)}
                workspace={workspace}
                entries={visibleEntries}
                properties={properties}
                onAddProperty={insertProperty}
                onColumnsReorder={reorderColumns}
                columnWidths={columnWidths}
                onColumnResize={resizeColumn}
                onEditProperty={editProperty}
                onDeleteProperty={(property) => void preparePropertyDeletion(property)}
                onEditTitleProperty={() => editProperty({ id: 0, name: tView('title'), type: 'text', options: [] })}
                onIconChange={savePropertyIcon}
                onTitleSave={saveTitle}
                onValueSave={saveValue}
                onRowsSave={(entry, property, rows) =>
                    saveAndRefresh(entry, property, async () => {
                        const saved = await savePropertyValue({ workspace, collection }, entry, property, rows);
                        applyValue(entry, saved);
                        return saved;
                    })
                }
                onCreateOption={createOption}
                onRelationsSave={saveRelations}
                onLocationSave={saveLocation}
            />
            <p className="text-sm text-muted-foreground">
                {filters.rules.length || searchQuery.trim()
                    ? tView('filtered', { visible: visibleEntries.length, count: entries.length })
                    : tView('entryCount', { count: entries.length })}
            </p>
            <DeletePropertyDialog
                property={propertyToDelete}
                formulas={dependentFormulas}
                error={deletePropertyError}
                pending={deletingProperty}
                onClose={() => setPropertyToDelete(null)}
                onConfirm={() => void deleteProperty()}
                onRetry={() => propertyToDelete && void preparePropertyDeletion(propertyToDelete)}
            />
            {iconEntry && (
                <IconSelector
                    article={iconEntry}
                    workspace={workspace}
                    open
                    onOpenChange={(open) => {
                        if (!open) setIconEntry(null);
                    }}
                    showTrigger={false}
                />
            )}
            <DeleteEntryDialog
                entry={entryToDelete}
                isDeleting={isDeleting}
                onClose={() => setEntryToDelete(null)}
                onDelete={() => void deleteEntry()}
            />
            {propertyTarget &&
                createPortal(
                    action?.kind === 'add' ? (
                        <AddPropertyForm
                            key={action.insert_relative_to + action.insert_side}
                            properties={formulaProperties}
                            error={formulaError}
                            onCancel={closeProperty}
                            onSubmit={createProperty}
                        />
                    ) : action?.kind === 'edit' ? (
                        <EditPropertyForm
                            key={action.property.id}
                            property={action.property}
                            entries={visibleEntries}
                            onDelete={(property) => void preparePropertyDeletion(property)}
                            properties={formulaProperties}
                            error={formulaError}
                            onCancel={closeProperty}
                            onSave={saveProperty}
                        />
                    ) : (
                        <InspectorSection title={tView('properties')}>
                            <div className="flex flex-col gap-1">
                                {properties.map((property) => {
                                    const Icon = propertyTypes[property.type].icon;
                                    return (
                                        <Button
                                            key={property.id}
                                            type="button"
                                            variant="ghost"
                                            className="min-h-11 justify-start"
                                            onClick={() => editProperty(property)}
                                        >
                                            <Icon />
                                            <span className="flex-1 truncate text-left">{property.name}</span>
                                            <ChevronRight />
                                        </Button>
                                    );
                                })}
                                <Button
                                    type="button"
                                    variant="outline"
                                    onClick={() => insertProperty(properties.at(-1)?.id ?? 0, 'right')}
                                >
                                    <Plus />
                                    {tView('addProperty')}
                                </Button>
                            </div>
                        </InspectorSection>
                    ),
                    propertyTarget,
                )}
        </div>
    );
}

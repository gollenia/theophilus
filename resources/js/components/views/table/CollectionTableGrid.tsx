import { Link } from '@inertiajs/react';
import { ArrowDown, ArrowUp } from 'lucide-react';
import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';
import { type Column, DataGrid, type DataGridHandle, type RenderCheckboxProps, SelectColumn } from 'react-data-grid';
import { useTranslation } from 'react-i18next';
import { AssignedTags } from '@/components/tags/TagSelector';
import { usePropertyFormatters } from '@/components/views/table/usePropertyFormatters';
import { useMobileSidebar } from '@/components/workspace/useMobileSidebar';
import { RepeaterPreviewValue } from './RepeaterPreviewValue';
import 'react-data-grid/lib/styles.css';

import { type BibleReference, BibleReferencePopover } from '@/components/editor/plugins/bible-kit';
import { Checkbox } from '@/components/ui/checkbox';
import { show as showArticle } from '@/routes/articles';
import { show as showArticleIcon } from '@/routes/articles/icon';
import { ColumnMenu } from './ColumnMenu';
import { BibleReferenceEditor, parseBibleReference } from './cells/BibleReferenceEditor';
import { BooleanCell } from './cells/BooleanCell';
import { DateEditor } from './cells/DateCell';
import { DurationEditor } from './cells/DurationCell';
import { HistoricalDateEditor } from './cells/HistoricalDateEditor';
import { LocationEditor } from './cells/LocationEditor';
import { MultiSelectEditor } from './cells/MultiSelectEditor';
import { NumberEditor } from './cells/NumberCell';
import { RatingCell } from './cells/RatingCell';
import { RelationEditor } from './cells/RelationEditor';
import { RepeaterEditor, type SaveRows } from './cells/RepeaterEditor';
import { SelectEditor } from './cells/SelectCell';
import { TextEditor } from './cells/TextCell';
import { TitleCell } from './cells/TitleCell';
import { TitleEditor } from './cells/TitleEditor';
import { computedPropertyTypes } from './computedProperty';
import { createFormulaDraft } from './formulaPreview';
import { PropertyIconSelector } from './PropertyIconSelector';
import { PropertyOptionBadge } from './PropertyOptionBadge';
import { formatDuration, safeWebUrl } from './propertyFormatting';
import type { CollectionEntry, CollectionProperty, PropertyValue, SortRule } from './types';

interface Props {
    canEdit: boolean;
    sorts: SortRule[];
    sorting: boolean;
    onSort: (propertyId: number) => void;
    onSortDirection: (propertyId: number, direction: 'asc' | 'desc') => void;
    onDeleteEntry?: (entry: CollectionEntry) => void;
    onFavoriteError: () => void;
    onIconEntry: (entry: CollectionEntry) => void;
    onCopyEntry: (entry: CollectionEntry) => void;
    onDuplicateEntry: (entry: CollectionEntry) => void;
    onCreateEntry: () => void;
    newEntryId: number | null;
    onNewEntryFocused: () => void;
    onLocationSave: (
        entry: CollectionEntry,
        property: CollectionProperty,
        location: import('./types').LocationValue | null,
    ) => void;
    onRelationsSave: (entry: CollectionEntry, property: CollectionProperty, ids: number[]) => void;
    onCreateOption: (property: CollectionProperty, label: string) => Promise<import('./types').PropertyOption>;
    workspace: { slug: string };
    entries: CollectionEntry[];
    properties: CollectionProperty[];
    onTitleSave: (entry: CollectionEntry, title: string) => void;
    onRowsSave: SaveRows;
    onValueSave: (
        entry: CollectionEntry,
        property: CollectionProperty,
        value: string | number | boolean | null,
        optionId?: number | null,
        optionIds?: number[],
    ) => void;
    onColumnsReorder: (source: string, target: string) => void;
    columnWidths: Record<string, number>;
    onColumnResize: (key: string, width: number) => void;
    onAddProperty: (propertyId: number, side: 'left' | 'right') => void;
    onIconChange: (property: CollectionProperty, iconType: 'emoji' | 'lucide', icon: string) => void;
    onEditProperty: (property: CollectionProperty) => void;
    onDeleteProperty: (property: CollectionProperty) => void;
    onEditTitleProperty: () => void;
}

function propertyValue(entry: CollectionEntry, propertyId: number): PropertyValue | undefined {
    return entry.property_values.find((value) => value.property_id === propertyId);
}

function renderSelectionCheckbox({ onChange, ...props }: RenderCheckboxProps) {
    return (
        <Checkbox
            {...props}
            className="mx-auto cursor-pointer data-disabled:cursor-not-allowed data-disabled:opacity-50"
            onCheckedChange={(checked, details) =>
                onChange(checked, 'shiftKey' in details.event && details.event.shiftKey === true)
            }
        />
    );
}

function FormulaCell({
    entry,
    property,
    draft,
    format,
}: {
    entry: CollectionEntry;
    property: CollectionProperty;
    draft: ReturnType<typeof createFormulaDraft>;
    format: ReturnType<typeof usePropertyFormatters>['formatFormulaValue'];
}) {
    const preview = useSyncExternalStore(
        draft.subscribe,
        () => draft.read(entry.id, property.id),
        () => undefined,
    );
    const result = preview ?? entry.formula_results?.[property.id];
    return result?.error ? '' : format(result?.value, property.configuration?.unit);
}

const gridRenderers = { renderCheckbox: renderSelectionCheckbox };

export function CollectionTableGrid({
    canEdit,
    sorts,
    sorting,
    onSort,
    onSortDirection,
    onDeleteEntry,
    onFavoriteError,
    onIconEntry,
    onCopyEntry,
    onDuplicateEntry,
    onCreateEntry,
    newEntryId,
    onNewEntryFocused,
    workspace,
    entries,
    properties,
    onTitleSave,
    onRowsSave,
    onValueSave,
    onColumnsReorder,
    columnWidths,
    onColumnResize,
    onAddProperty,
    onIconChange,
    onEditProperty,
    onDeleteProperty,
    onEditTitleProperty,
    onCreateOption,
    onRelationsSave,
    onLocationSave,
}: Props) {
    const formats = usePropertyFormatters();
    const { t: tView } = useTranslation('collections');
    function sortLabel(propertyId: number, name: string) {
        const direction = sorts.find((sort) => sort.property_id === propertyId)?.direction;
        return tView(direction === 'desc' ? 'sortColumnDesc' : direction === 'asc' ? 'sortColumnAsc' : 'sortColumn', {
            name,
        });
    }

    const grid = useRef<DataGridHandle>(null);
    const [formulaDraft] = useState(createFormulaDraft);
    useLayoutEffect(() => {
        const element = grid.current?.element;
        if (!element) return;
        const topbar = element.closest('main')?.parentElement?.querySelector(':scope > header');
        // The grid already pins column headers during internal scrolling. Account
        // for the part of its viewport hidden by the workspace bar during page scroll.
        function updateOffset() {
            if (!element) return;
            const top = element.getBoundingClientRect().top + element.clientTop;
            const offset = Math.max(0, (topbar?.getBoundingClientRect().bottom ?? 0) - top);
            element.style.setProperty('--collection-header-offset', `${offset}px`);
        }
        updateOffset();
        const observer = new ResizeObserver(updateOffset);
        observer.observe(element);
        if (topbar) observer.observe(topbar);
        window.addEventListener('scroll', updateOffset, { passive: true });
        return () => {
            window.removeEventListener('scroll', updateOffset);
            observer.disconnect();
        };
    }, []);
    const [selectedRows, setSelectedRows] = useState<ReadonlySet<number>>(new Set());
    useEffect(() => {
        const ids = new Set(entries.map((entry) => entry.id));
        setSelectedRows((selected) => {
            const next = new Set([...selected].filter((id) => ids.has(id)));
            return next.size === selected.size ? selected : next;
        });
    }, [entries]);
    useEffect(() => {
        if (newEntryId === null) return;
        const rowIdx = entries.findIndex((entry) => entry.id === newEntryId);
        if (rowIdx < 0) return;
        grid.current?.scrollToCell({ rowIdx, idx: 1 });
        grid.current?.setActivePosition({ rowIdx, idx: 1 }, { enableEditor: true, shouldFocus: true });
        onNewEntryFocused();
    }, [entries, newEntryId, onNewEntryFocused]);
    const mobile = useMobileSidebar();
    const columns: readonly Column<CollectionEntry>[] = [
        { ...SelectColumn, frozen: true },
        {
            key: 'title',
            name: tView('title'),
            frozen: !mobile,
            width: columnWidths.title ?? 300,
            minWidth: 40,
            maxWidth: 4000,
            resizable: true,
            renderHeaderCell: () => (
                <ColumnMenu
                    canEdit={canEdit}
                    sortable
                    sorting={sorting}
                    titleColumn
                    onEdit={onEditTitleProperty}
                    onSort={(direction) => onSortDirection(0, direction)}
                    onInsert={(side) => onAddProperty(0, side)}
                >
                    <button
                        type="button"
                        aria-label={sortLabel(0, tView('title'))}
                        className="flex min-w-0 flex-1 items-center gap-1 text-left text-sm font-medium"
                        disabled={!canEdit || sorting}
                        onClick={() => onSort(0)}
                    >
                        <span className="flex-1 truncate">{tView('title')}</span>
                        {sorts.find((sort) => sort.property_id === 0)?.direction === 'desc' ? (
                            <ArrowDown className="size-4" />
                        ) : sorts.some((sort) => sort.property_id === 0) ? (
                            <ArrowUp className="size-4" />
                        ) : null}
                    </button>
                </ColumnMenu>
            ),
            editorOptions: { commitOnOutsideClick: false },
            renderCell: ({ row, rowIdx }) =>
                row.id === 0 ? (
                    <span className="text-muted-foreground">{tView('newEntry')}</span>
                ) : (
                    <TitleCell
                        entry={row}
                        workspace={workspace}
                        onFavoriteError={onFavoriteError}
                        articleUrl={showArticle.url({ workspace, article: row })}
                        iconUrl={showArticleIcon.url({ workspace, article: row })}
                        onEdit={
                            canEdit
                                ? () =>
                                      grid.current?.setActivePosition(
                                          { rowIdx, idx: 1 },
                                          { enableEditor: true, shouldFocus: true },
                                      )
                                : undefined
                        }
                        onDelete={onDeleteEntry ? () => onDeleteEntry(row) : undefined}
                        onIcon={canEdit ? () => onIconEntry(row) : undefined}
                        onCopy={() => onCopyEntry(row)}
                        onDuplicate={canEdit ? () => onDuplicateEntry(row) : undefined}
                    />
                ),
            renderEditCell: ({ row, onClose }) => (
                <TitleEditor title={row.title} onClose={onClose} onSave={(title) => onTitleSave(row, title)} />
            ),
        },
        ...properties.map(
            (property): Column<CollectionEntry> => ({
                key: `property-${property.id}`,
                name: property.name,
                width: columnWidths[`property-${property.id}`] ?? 200,
                minWidth: 40,
                maxWidth: 4000,
                resizable: true,
                draggable: true,
                renderHeaderCell: () => (
                    <ColumnMenu
                        canEdit={canEdit}
                        sortable={
                            property.type !== 'tags' &&
                            property.type !== 'formula' &&
                            !computedPropertyTypes.includes(property.type)
                        }
                        sorting={sorting}
                        titleColumn={false}
                        onEdit={() => onEditProperty(property)}
                        onDelete={() => onDeleteProperty(property)}
                        onSort={(direction) => onSortDirection(property.id, direction)}
                        onInsert={(side) => onAddProperty(property.id, side)}
                    >
                        <PropertyIconSelector
                            property={property}
                            onSelect={(iconType, icon) => onIconChange(property, iconType, icon)}
                        />
                        <button
                            type="button"
                            aria-label={sortLabel(property.id, property.name)}
                            className="flex min-w-0 flex-1 items-center gap-1 text-left text-sm font-medium"
                            disabled={
                                !canEdit ||
                                sorting ||
                                property.type === 'tags' ||
                                property.type === 'formula' ||
                                computedPropertyTypes.includes(property.type)
                            }
                            onClick={() => onSort(property.id)}
                        >
                            <span className="flex-1 truncate">{property.name}</span>
                            {sorts.find((sort) => sort.property_id === property.id)?.direction === 'desc' ? (
                                <ArrowDown className="size-4" />
                            ) : sorts.some((sort) => sort.property_id === property.id) ? (
                                <ArrowUp className="size-4" />
                            ) : null}
                        </button>
                    </ColumnMenu>
                ),
                editable: property.type === 'repeater' ? canEdit : undefined,
                editorOptions: { commitOnOutsideClick: false, closeOnExternalRowChange: false },
                renderCell: ({ row }) => {
                    if (row.id === 0) return null;
                    if (property.type === 'tags') return <AssignedTags articleId={row.id} />;
                    const value = propertyValue(row, property.id);
                    if (property.type === 'repeater') {
                        const preview = formats.repeater(property, value?.value_text);
                        return preview.value ? (
                            <RepeaterPreviewValue preview={preview} />
                        ) : canEdit ? (
                            tView('repeater.openRows')
                        ) : (
                            ''
                        );
                    }
                    if (property.type === 'bible_reference') {
                        const reference = parseBibleReference(value?.value_text);
                        return reference ? (
                            <BibleReferenceCell
                                reference={reference}
                                value={value?.value_text}
                                canEdit={canEdit}
                                onSave={(next) => onValueSave(row, property, next)}
                            />
                        ) : (
                            ''
                        );
                    }
                    if (computedPropertyTypes.includes(property.type))
                        return formats.formatComputedProperty(row, property.type);
                    if (property.type === 'formula')
                        return (
                            <FormulaCell
                                draft={formulaDraft}
                                entry={row}
                                property={property}
                                format={formats.formatFormulaValue}
                            />
                        );
                    if (property.type === 'rating')
                        return (
                            <RatingCell
                                value={value?.value_number}
                                onChange={canEdit ? (next) => onValueSave(row, property, next) : undefined}
                            />
                        );
                    if (property.type === 'url' && safeWebUrl(value?.value_text))
                        return (
                            <a
                                href={safeWebUrl(value?.value_text) ?? undefined}
                                target="_blank"
                                rel="noopener noreferrer"
                                onClick={(event) => event.stopPropagation()}
                                className="truncate underline"
                            >
                                {value?.value_text}
                            </a>
                        );
                    if (property.type === 'email' && value?.value_text)
                        return (
                            <a
                                href={`mailto:${encodeURIComponent(value.value_text)}`}
                                onClick={(event) => event.stopPropagation()}
                                className="underline"
                            >
                                {value.value_text}
                            </a>
                        );
                    if (property.type === 'relation')
                        return (
                            <div className="flex gap-2 overflow-hidden">
                                {row.outgoing_relations
                                    ?.filter(
                                        (relation) => relation.property_id === property.id && relation.target_article,
                                    )
                                    .map((relation) => (
                                        <Link
                                            className="truncate underline"
                                            key={relation.target_article_id}
                                            href={showArticle.url({ workspace, article: relation.target_article_id })}
                                            onClick={(event) => event.stopPropagation()}
                                        >
                                            {relation.target_article?.title || tView('untitled')}
                                        </Link>
                                    ))}
                            </div>
                        );
                    if (property.type === 'historical_date') return formats.formatHistoricalDate(value?.value_text);
                    if (property.type === 'person') return value?.person?.name ?? '';
                    if (property.type === 'duration') return formatDuration(value?.value_number);
                    if (property.type === 'date') return formats.formatDate(value?.value_date);
                    if (property.type === 'number')
                        return formats.formatNumber(
                            value?.value_number,
                            property.configuration?.decimal_places ?? 0,
                            property.configuration?.unit,
                        );
                    if (property.type === 'boolean')
                        return (
                            <BooleanCell
                                value={value?.value_boolean ?? null}
                                onChange={(next) => onValueSave(row, property, next)}
                            />
                        );
                    if (property.type === 'select' || property.type === 'multi_select' || property.type === 'status')
                        return (
                            <div className="flex items-center gap-1 overflow-hidden">
                                {value?.options.map((option) => (
                                    <PropertyOptionBadge key={option.id} option={option} />
                                ))}
                            </div>
                        );
                    return value?.value_text ?? value?.value_number?.toString() ?? value?.value_date ?? '';
                },
                renderEditCell:
                    property.type === 'tags' ||
                    property.type === 'formula' ||
                    property.type === 'rating' ||
                    computedPropertyTypes.includes(property.type)
                        ? undefined
                        : ({ row, onClose }) => {
                              const value = propertyValue(row, property.id);
                              function preview(next: string | number | null) {
                                  formulaDraft.update(row, properties, {
                                      property_id: property.id,
                                      options: [],
                                      value_boolean: null,
                                      value_date: null,
                                      value_number: typeof next === 'number' && Number.isFinite(next) ? next : null,
                                      value_text: typeof next === 'string' ? next : null,
                                  });
                              }
                              if (property.type === 'repeater')
                                  return (
                                      <RepeaterEditor
                                          properties={properties}
                                          formulaDraft={formulaDraft}
                                          entry={row}
                                          property={property}
                                          onClose={() => onClose(false)}
                                          onSave={onRowsSave}
                                      />
                                  );
                              if (property.type === 'bible_reference')
                                  return (
                                      <BibleReferenceEditor
                                          value={value?.value_text}
                                          onClose={onClose}
                                          onSave={(next) => onValueSave(row, property, next)}
                                      />
                                  );
                              if (property.type === 'location')
                                  return (
                                      <LocationEditor
                                          workspace={workspace}
                                          value={value}
                                          onClose={onClose}
                                          onSave={(location) => onLocationSave(row, property, location)}
                                      />
                                  );
                              if (property.type === 'relation')
                                  return (
                                      <RelationEditor
                                          workspace={workspace}
                                          relations={(row.outgoing_relations ?? []).filter(
                                              (relation) => relation.property_id === property.id,
                                          )}
                                          onClose={onClose}
                                          onSave={(ids) => onRelationsSave(row, property, ids)}
                                      />
                                  );
                              if (property.type === 'person')
                                  return (
                                      <SelectEditor
                                          options={(property.people ?? []).map((person, position) => ({
                                              id: person.id,
                                              label: person.name,
                                              position,
                                          }))}
                                          selectedId={value?.value_user_id ?? undefined}
                                          onClose={onClose}
                                          onSave={(next) => onValueSave(row, property, next)}
                                      />
                                  );
                              if (property.type === 'duration')
                                  return (
                                      <DurationEditor
                                          value={value?.value_number ?? null}
                                          onClose={onClose}
                                          onSave={(next) => onValueSave(row, property, next)}
                                      />
                                  );
                              if (property.type === 'number')
                                  return (
                                      <NumberEditor
                                          onDraft={preview}
                                          clearDraft={formulaDraft.clear}
                                          value={value?.value_number ?? null}
                                          onClose={onClose}
                                          onSave={(next) => onValueSave(row, property, next)}
                                      />
                                  );
                              if (property.type === 'historical_date')
                                  return (
                                      <HistoricalDateEditor
                                          value={value?.value_text}
                                          onClose={onClose}
                                          onSave={(next) => onValueSave(row, property, next)}
                                      />
                                  );
                              if (property.type === 'date')
                                  return (
                                      <DateEditor
                                          value={value?.value_date ?? null}
                                          onClose={onClose}
                                          onSave={(next) => onValueSave(row, property, next)}
                                      />
                                  );
                              if (property.type === 'multi_select')
                                  return (
                                      <MultiSelectEditor
                                          onCreate={(label) => onCreateOption(property, label)}
                                          options={property.options}
                                          selectedIds={value?.options.map((option) => option.id) ?? []}
                                          onClose={onClose}
                                          onSave={(ids) => onValueSave(row, property, null, null, ids)}
                                      />
                                  );
                              if (property.type === 'select' || property.type === 'status')
                                  return (
                                      <SelectEditor
                                          options={property.options}
                                          status={property.type === 'status'}
                                          selectedId={value?.options[0]?.id}
                                          onClose={onClose}
                                          onSave={(next) => onValueSave(row, property, null, next)}
                                      />
                                  );
                              return (
                                  <TextEditor
                                      onDraft={preview}
                                      clearDraft={formulaDraft.clear}
                                      value={value?.value_text ?? ''}
                                      onClose={onClose}
                                      onSave={(next) => onValueSave(row, property, next)}
                                  />
                              );
                          },
            }),
        ),
    ];
    const emptyRow: CollectionEntry = { id: 0, title: '', property_values: [], outgoing_relations: [] };
    const rows = [...entries, emptyRow];
    const height = 36 + rows.length * 36 + 16;
    return (
        <DataGrid
            ref={grid}
            rowKeyGetter={(row) => row.id}
            renderers={gridRenderers}
            selectedRows={selectedRows}
            onSelectedRowsChange={setSelectedRows}
            isRowSelectionDisabled={(row) => row.id === 0}
            className="w-full rounded-lg border scheme-light !overflow-auto dark:scheme-dark [scroll-padding-block-start:calc(var(--rdg-header-row-height)+var(--collection-header-offset,0px))]!"
            headerRowClass="[&>.rdg-cell]:sticky! [&>.rdg-cell]:[inset-block-start:var(--collection-header-offset,0px)]! [&>.rdg-cell]:bg-(--rdg-header-background-color)"
            columns={columns}
            rows={rows}
            rowHeight={36}
            headerRowHeight={36}
            style={{ height, maxHeight: 'max(16rem, 70dvh)' }}
            onColumnsReorder={onColumnsReorder}
            onColumnResize={(column, width) => onColumnResize(column.key, width)}
            onCellMouseDown={() => {
                // The grid switches cells on mouse down, before the browser would fire blur.
                grid.current?.element
                    ?.querySelector<HTMLInputElement>('input[data-cell-navigation="arrows"]:focus')
                    ?.blur();
            }}
            onCellClick={(args, event) => {
                if (args.row.id === 0) {
                    event.preventGridDefault();
                    onCreateEntry();
                } else if (
                    canEdit &&
                    properties.some((p) => p.type === 'repeater' && args.column.key === `property-${p.id}`)
                ) {
                    event.preventGridDefault();
                    args.setActivePosition(true);
                }
            }}
            onCellDoubleClick={(args, event) => {
                if (args.row.id === 0) event.preventGridDefault();
            }}
            onCellKeyDown={(args, event) => {
                if (args.mode === 'EDIT') {
                    const input = event.target;
                    if (
                        !(input instanceof HTMLInputElement) ||
                        input.dataset.cellNavigation !== 'arrows' ||
                        event.nativeEvent.isComposing ||
                        event.altKey ||
                        event.ctrlKey ||
                        event.metaKey ||
                        event.shiftKey
                    )
                        return;
                    const { key } = event;
                    if (
                        key === 'ArrowUp' ||
                        key === 'ArrowDown' ||
                        (key === 'ArrowLeft' && input.selectionEnd === 0) ||
                        (key === 'ArrowRight' && input.selectionStart === input.value.length)
                    ) {
                        // Commit through the same blur handler as a mouse click before the grid unmounts the editor.
                        input.blur();
                        args.navigate();
                    }
                    return;
                }
                if (args.row.id !== 0) return;
                if (event.key === 'Enter' || event.key === ' ') {
                    event.preventGridDefault();
                    event.preventDefault();
                    onCreateEntry();
                } else if (
                    event.key.length === 1 ||
                    event.key === 'F2' ||
                    event.key === 'Backspace' ||
                    event.key === 'Delete'
                ) {
                    event.preventGridDefault();
                }
            }}
        />
    );
}

function BibleReferenceCell({
    reference,
    value,
    canEdit,
    onSave,
}: {
    reference: BibleReference;
    value: string | null | undefined;
    canEdit: boolean;
    onSave: (value: string | null) => void;
}) {
    const [editing, setEditing] = useState(false);
    return (
        <>
            <BibleReferencePopover reference={reference} onEdit={canEdit ? () => setEditing(true) : undefined} />
            {editing && <BibleReferenceEditor value={value} onClose={() => setEditing(false)} onSave={onSave} />}
        </>
    );
}

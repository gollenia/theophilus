import { Link } from '@inertiajs/react';
import { ArrowDown, ArrowUp, Columns3, Settings2 } from 'lucide-react';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { type Column, DataGrid, type DataGridHandle, type RenderCheckboxProps, SelectColumn } from 'react-data-grid';
import { requestDocumentSmoothing } from '@/components/editor/text-smoothing-navigation';
import 'react-data-grid/lib/styles.css';

import { type BibleReference, BibleReferencePopover } from '@/components/editor/plugins/bible-kit';
import { Checkbox } from '@/components/ui/checkbox';
import { ContextMenu, ContextMenuContent, ContextMenuItem, ContextMenuTrigger } from '@/components/ui/context-menu';
import { show as showArticle } from '@/routes/articles';
import { show as showArticleIcon } from '@/routes/articles/icon';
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
import { SelectEditor } from './cells/SelectCell';
import { TextEditor } from './cells/TextCell';
import { TitleCell } from './cells/TitleCell';
import { TitleEditor } from './cells/TitleEditor';
import { computedPropertyTypes, formatComputedProperty } from './computedProperty';
import { formatHistoricalDate } from './historicalDate';
import { PropertyIconSelector } from './PropertyIconSelector';
import { PropertyOptionBadge } from './PropertyOptionBadge';
import { formatDate, formatDuration, formatFormulaValue, formatNumber, safeWebUrl } from './propertyFormatting';
import type { CollectionEntry, CollectionProperty, PropertyValue, SortRule } from './types';

interface Props {
    canEdit: boolean;
    sorts: SortRule[];
    sorting: boolean;
    onSort: (propertyId: number) => void;
    onSortDirection: (propertyId: number, direction: 'asc' | 'desc') => void;
    onDeleteEntry?: (entry: CollectionEntry) => void;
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
    onValueSave: (
        entry: CollectionEntry,
        property: CollectionProperty,
        value: string | number | boolean | null,
        optionId?: number | null,
        optionIds?: number[],
    ) => void;
    onColumnsReorder: (source: string, target: string) => void;
    onAddProperty: (propertyId: number, side: 'left' | 'right', anchor: HTMLElement) => void;
    onIconChange: (property: CollectionProperty, iconType: 'emoji' | 'lucide', icon: string) => void;
    onEditProperty: (property: CollectionProperty) => void;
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

const gridRenderers = { renderCheckbox: renderSelectionCheckbox };

function ColumnMenu({
    canEdit,
    sortable,
    sorting,
    titleColumn,
    onEdit,
    onSort,
    onInsert,
    children,
}: {
    canEdit: boolean;
    sortable: boolean;
    sorting: boolean;
    titleColumn: boolean;
    onEdit: () => void;
    onSort: (direction: 'asc' | 'desc') => void;
    onInsert: (side: 'left' | 'right', anchor: HTMLElement) => void;
    children: ReactNode;
}) {
    const anchorRef = useRef<HTMLDivElement>(null);
    const insert = (side: 'left' | 'right') => {
        if (anchorRef.current) onInsert(side, anchorRef.current);
    };
    const actions = [
        { label: 'Bearbeiten', icon: Settings2, disabled: !canEdit, run: onEdit },
        {
            label: 'Aufsteigend sortieren',
            icon: ArrowUp,
            disabled: !canEdit || !sortable || sorting,
            run: () => onSort('asc'),
        },
        {
            label: 'Absteigend sortieren',
            icon: ArrowDown,
            disabled: !canEdit || !sortable || sorting,
            run: () => onSort('desc'),
        },
        {
            label: 'Property links einfügen',
            icon: Columns3,
            disabled: !canEdit || titleColumn,
            run: () => insert('left'),
        },
        { label: 'Property rechts einfügen', icon: Columns3, disabled: !canEdit, run: () => insert('right') },
    ];
    return (
        <ContextMenu>
            <ContextMenuTrigger ref={anchorRef} className="flex w-full min-w-0 items-center gap-1">
                {children}
            </ContextMenuTrigger>
            <ContextMenuContent>
                {actions.map(({ label, icon: Icon, disabled, run }) => (
                    <ContextMenuItem key={label} disabled={disabled} onClick={() => window.setTimeout(run, 0)}>
                        <Icon />
                        {label}
                    </ContextMenuItem>
                ))}
            </ContextMenuContent>
        </ContextMenu>
    );
}

export function CollectionTableGrid({
    canEdit,
    sorts,
    sorting,
    onSort,
    onSortDirection,
    onDeleteEntry,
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
    onValueSave,
    onColumnsReorder,
    onAddProperty,
    onIconChange,
    onEditProperty,
    onEditTitleProperty,
    onCreateOption,
    onRelationsSave,
    onLocationSave,
}: Props) {
    const grid = useRef<DataGridHandle>(null);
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
    const columns: readonly Column<CollectionEntry>[] = [
        { ...SelectColumn, frozen: true },
        {
            key: 'title',
            name: 'Titel',
            frozen: true,
            width: 300,
            resizable: true,
            renderHeaderCell: () => (
                <ColumnMenu
                    canEdit={canEdit}
                    sortable
                    sorting={sorting}
                    titleColumn
                    onEdit={onEditTitleProperty}
                    onSort={(direction) => onSortDirection(0, direction)}
                    onInsert={(side, anchor) => onAddProperty(0, side, anchor)}
                >
                    <button
                        type="button"
                        aria-label={`Titel sortieren${sorts.some((sort) => sort.property_id === 0) ? (sorts.find((sort) => sort.property_id === 0)?.direction === 'desc' ? ', absteigend' : ', aufsteigend') : ''}`}
                        className="flex min-w-0 flex-1 items-center gap-1 text-left text-sm font-medium"
                        disabled={!canEdit || sorting}
                        onClick={() => onSort(0)}
                    >
                        <span className="flex-1 truncate">Titel</span>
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
                    <span className="text-muted-foreground">+ Neuer Eintrag</span>
                ) : (
                    <TitleCell
                        entry={row}
                        articleUrl={showArticle.url({ workspace, article: row })}
                        iconUrl={showArticleIcon.url({ workspace, article: row })}
                        onSmooth={
                            canEdit
                                ? () =>
                                      requestDocumentSmoothing({
                                          workspace: workspace.slug,
                                          article: row.id,
                                          url: showArticle.url({ workspace, article: row }),
                                      })
                                : undefined
                        }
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
                width: 200,
                resizable: true,
                draggable: true,
                renderHeaderCell: () => (
                    <ColumnMenu
                        canEdit={canEdit}
                        sortable={property.type !== 'formula' && !computedPropertyTypes.includes(property.type)}
                        sorting={sorting}
                        titleColumn={false}
                        onEdit={() => onEditProperty(property)}
                        onSort={(direction) => onSortDirection(property.id, direction)}
                        onInsert={(side, anchor) => onAddProperty(property.id, side, anchor)}
                    >
                        <PropertyIconSelector
                            property={property}
                            onSelect={(iconType, icon) => onIconChange(property, iconType, icon)}
                        />
                        <button
                            type="button"
                            aria-label={`${property.name} sortieren${sorts.some((sort) => sort.property_id === property.id) ? (sorts.find((sort) => sort.property_id === property.id)?.direction === 'desc' ? ', absteigend' : ', aufsteigend') : ''}`}
                            className="flex min-w-0 flex-1 items-center gap-1 text-left text-sm font-medium"
                            disabled={
                                !canEdit ||
                                sorting ||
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
                editorOptions: { commitOnOutsideClick: false, closeOnExternalRowChange: false },
                renderCell: ({ row }) => {
                    if (row.id === 0) return null;
                    const value = propertyValue(row, property.id);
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
                        return formatComputedProperty(row, property.type);
                    if (property.type === 'formula') {
                        const result = row.formula_results?.[property.id];
                        return result?.error ? '' : formatFormulaValue(result?.value, property.configuration?.unit);
                    }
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
                                            {relation.target_article?.title || 'Ohne Titel'}
                                        </Link>
                                    ))}
                            </div>
                        );
                    if (property.type === 'historical_date') return formatHistoricalDate(value?.value_text);
                    if (property.type === 'person') return value?.person?.name ?? '';
                    if (property.type === 'duration') return formatDuration(value?.value_number);
                    if (property.type === 'date') return formatDate(value?.value_date);
                    if (property.type === 'number')
                        return formatNumber(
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
                    property.type === 'formula' ||
                    property.type === 'rating' ||
                    computedPropertyTypes.includes(property.type)
                        ? undefined
                        : ({ row, onClose }) => {
                              const value = propertyValue(row, property.id);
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
            className="w-full rounded-lg border scheme-light !overflow-x-auto !overflow-y-hidden [scrollbar-width:thin] dark:scheme-dark"
            columns={columns}
            rows={rows}
            rowHeight={36}
            headerRowHeight={36}
            style={{ height }}
            onColumnsReorder={onColumnsReorder}
            onCellClick={(args, event) => {
                if (args.row.id === 0) {
                    event.preventGridDefault();
                    onCreateEntry();
                }
            }}
            onCellDoubleClick={(args, event) => {
                if (args.row.id === 0) event.preventGridDefault();
            }}
            onCellKeyDown={(args, event) => {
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

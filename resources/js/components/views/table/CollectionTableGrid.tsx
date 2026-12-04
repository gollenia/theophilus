import { Link } from '@inertiajs/react';
import { ArrowDown, ArrowUp, Columns3, MoreHorizontal, Settings2 } from 'lucide-react';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { type Column, DataGrid, type DataGridHandle, type RenderCheckboxProps, SelectColumn } from 'react-data-grid';
import 'react-data-grid/lib/styles.css';

import { type BibleReference, BibleReferencePopover } from '@/components/editor/plugins/bible-kit';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { ContextMenu, ContextMenuContent, ContextMenuItem, ContextMenuTrigger } from '@/components/ui/context-menu';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { show as showArticle } from '@/routes/articles';
import { show as showArticleIcon } from '@/routes/articles/icon';
import { BibleReferenceEditor, parseBibleReference } from './cells/BibleReferenceEditor';
import { BooleanCell } from './cells/BooleanCell';
import { DateEditor } from './cells/DateCell';
import { LocationEditor } from './cells/LocationEditor';
import { MultiSelectEditor } from './cells/MultiSelectEditor';
import { NumberEditor } from './cells/NumberCell';
import { RelationEditor } from './cells/RelationEditor';
import { SelectEditor } from './cells/SelectCell';
import { TextEditor } from './cells/TextCell';
import { TitleCell } from './cells/TitleCell';
import { TitleEditor } from './cells/TitleEditor';
import { PropertyIconSelector } from './PropertyIconSelector';
import { PropertyOptionBadge } from './PropertyOptionBadge';
import { formatDate, formatFormulaValue, formatNumber } from './propertyFormatting';
import type { CollectionEntry, CollectionProperty, PropertyValue, SortRule } from './types';

interface Props {
    canEdit: boolean;
    sorts: SortRule[];
    sorting: boolean;
    onSort: (propertyId: number) => void;
    onSortDirection: (propertyId: number, direction: 'asc' | 'desc') => void;
    onDeleteEntry?: (entry: CollectionEntry) => void;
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
    onAddProperty: (propertyId: number, side: 'left' | 'right') => void;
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
    name,
    canEdit,
    sortable,
    sorting,
    titleColumn,
    onEdit,
    onSort,
    onInsert,
    children,
}: {
    name: string;
    canEdit: boolean;
    sortable: boolean;
    sorting: boolean;
    titleColumn: boolean;
    onEdit: () => void;
    onSort: (direction: 'asc' | 'desc') => void;
    onInsert: (side: 'left' | 'right') => void;
    children: ReactNode;
}) {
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
            run: () => onInsert('left'),
        },
        { label: 'Property rechts einfügen', icon: Columns3, disabled: !canEdit, run: () => onInsert('right') },
    ];
    return (
        <ContextMenu>
            <ContextMenuTrigger className="flex w-full min-w-0 items-center gap-1">
                {children}
                {canEdit && (
                    <DropdownMenu>
                        <DropdownMenuTrigger
                            render={
                                <Button
                                    type="button"
                                    size="icon-xs"
                                    variant="ghost"
                                    aria-label={`${name}: Spaltenmenü`}
                                    onClick={(event) => event.stopPropagation()}
                                />
                            }
                        >
                            <MoreHorizontal />
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                            {actions.map(({ label, icon: Icon, disabled, run }) => (
                                <DropdownMenuItem
                                    key={label}
                                    disabled={disabled}
                                    onClick={() => window.setTimeout(run, 0)}
                                >
                                    <Icon />
                                    {label}
                                </DropdownMenuItem>
                            ))}
                        </DropdownMenuContent>
                    </DropdownMenu>
                )}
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
                    name="Titel"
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
                        name={property.name}
                        canEdit={canEdit}
                        sortable={property.type !== 'formula'}
                        sorting={sorting}
                        titleColumn={false}
                        onEdit={() => onEditProperty(property)}
                        onSort={(direction) => onSortDirection(property.id, direction)}
                        onInsert={(side) => onAddProperty(property.id, side)}
                    >
                        <PropertyIconSelector
                            property={property}
                            onSelect={(iconType, icon) => onIconChange(property, iconType, icon)}
                        />
                        <button
                            type="button"
                            aria-label={`${property.name} sortieren${sorts.some((sort) => sort.property_id === property.id) ? (sorts.find((sort) => sort.property_id === property.id)?.direction === 'desc' ? ', absteigend' : ', aufsteigend') : ''}`}
                            className="flex min-w-0 flex-1 items-center gap-1 text-left text-sm font-medium"
                            disabled={!canEdit || sorting || property.type === 'formula'}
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
                    if (property.type === 'formula') {
                        const result = row.formula_results?.[property.id];
                        return result?.error ? '' : formatFormulaValue(result?.value, property.configuration?.unit);
                    }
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
                    if (property.type === 'select' || property.type === 'multi_select')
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
                    property.type === 'formula'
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
                              if (property.type === 'number')
                                  return (
                                      <NumberEditor
                                          value={value?.value_number ?? null}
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
                              if (property.type === 'select')
                                  return (
                                      <SelectEditor
                                          options={property.options}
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

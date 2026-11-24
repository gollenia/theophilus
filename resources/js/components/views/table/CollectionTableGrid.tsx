import { DataGrid, type Column } from 'react-data-grid';
import { Plus } from 'lucide-react';
import 'react-data-grid/lib/styles.css';

import { Button } from '@/components/ui/button';
import { show as showArticle } from '@/routes/articles';
import { BooleanCell } from './cells/BooleanCell';
import { DateEditor } from './cells/DateCell';
import { NumberEditor } from './cells/NumberCell';
import { SelectEditor } from './cells/SelectCell';
import { TextEditor } from './cells/TextCell';
import { TitleCell, TitleEditor } from './cells/TitleCell';
import { PropertyIconSelector } from './PropertyIconSelector';
import type { CollectionEntry, CollectionProperty, PropertyValue } from './types';

interface Props { workspace: { slug: string }; entries: CollectionEntry[]; properties: CollectionProperty[]; onTitleSave: (entry: CollectionEntry, title: string) => void; onValueSave: (entry: CollectionEntry, property: CollectionProperty, value: string | number | boolean | null, optionId?: number | null) => void; onColumnsReorder: (source: string, target: string) => void; onAddProperty: () => void; onIconChange: (property: CollectionProperty, iconType: 'emoji' | 'lucide', icon: string) => void; onEditProperty: (property: CollectionProperty) => void; onEditTitleProperty: () => void }

function propertyValue(entry: CollectionEntry, propertyId: number): PropertyValue | undefined { return entry.property_values.find((value) => value.property_id === propertyId); }

export function CollectionTableGrid({ workspace, entries, properties, onTitleSave, onValueSave, onColumnsReorder, onAddProperty, onIconChange, onEditProperty, onEditTitleProperty }: Props) {
    const columns: readonly Column<CollectionEntry>[] = [{ key: 'title', name: 'Titel', frozen: true, width: 300, resizable: true, renderHeaderCell: () => <Button size="sm" variant="ghost" onClick={onEditTitleProperty}>Titel</Button>, editorOptions: { commitOnOutsideClick: false }, renderCell: ({ row }) => <TitleCell articleUrl={showArticle.url({ workspace, article: row })} title={row.title} />, renderEditCell: ({ row, onClose }) => <TitleEditor title={row.title} onClose={onClose} onSave={(title) => onTitleSave(row, title)} /> }, ...properties.map((property): Column<CollectionEntry> => ({ key: `property-${property.id}`, name: property.name, width: 200, resizable: true, draggable: true, renderHeaderCell: () => <div className="flex w-full items-center gap-1" onClick={() => onEditProperty(property)} onKeyDown={(event) => event.key === 'Enter' && onEditProperty(property)} role="button" tabIndex={0}><PropertyIconSelector property={property} onSelect={(iconType, icon) => onIconChange(property, iconType, icon)} /><span className="truncate">{property.name}</span></div>, editorOptions: { commitOnOutsideClick: false, closeOnExternalRowChange: false }, renderCell: ({ row }) => { const value = propertyValue(row, property.id); if (property.type === 'boolean') return <BooleanCell value={value?.value_boolean ?? null} onChange={(next) => onValueSave(row, property, next)} />; if (property.type === 'select') return value?.options[0]?.label ?? ''; return value?.value_text ?? value?.value_number?.toString() ?? value?.value_date ?? ''; }, renderEditCell: ({ row, onClose }) => { const value = propertyValue(row, property.id); if (property.type === 'number') return <NumberEditor value={value?.value_number ?? null} onClose={onClose} onSave={(next) => onValueSave(row, property, next)} />; if (property.type === 'date') return <DateEditor value={value?.value_date ?? null} onClose={onClose} onSave={(next) => onValueSave(row, property, next)} />; if (property.type === 'select') return <SelectEditor options={property.options} selectedId={value?.options[0]?.id} onClose={onClose} onSave={(next) => onValueSave(row, property, null, next)} />; return <TextEditor value={value?.value_text ?? ''} onClose={onClose} onSave={(next) => onValueSave(row, property, next)} />; } })), { key: 'add-property', name: '', width: 200, renderHeaderCell: () => <Button className="text-muted-foreground" size="sm" variant="ghost" onClick={onAddProperty}><Plus />Eigenschaft hinzufügen</Button>, renderCell: () => null }];
    const height = 36 + Math.max(entries.length, 1) * 36;
    return <DataGrid className="rdg-light w-full rounded-lg border !overflow-x-auto !overflow-y-hidden" columns={columns} rows={entries} rowHeight={36} headerRowHeight={36} style={{ height }} onColumnsReorder={onColumnsReorder} />;
}

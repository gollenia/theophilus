import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import type { CollectionProperty } from './types';

type Option = { id?: number; label: string; color: string | null };
export function EditPropertyDialog({ open, property, onOpenChange, onSave }: { open: boolean; property: CollectionProperty | null; onOpenChange: (open: boolean) => void; onSave: (property: CollectionProperty, name: string, options?: Option[]) => void }) {
    const [name, setName] = useState('');
    const [options, setOptions] = useState<Option[]>([]);
    useEffect(() => { setName(property?.name ?? ''); setOptions(property?.options.map((option) => ({ id: option.id, label: option.label, color: option.color ?? null })) ?? []); }, [property]);
    if (!property) return null;
    const hasOptions = property.type === 'select' || property.type === 'multi_select';
    return <Dialog open={open} onOpenChange={onOpenChange}><DialogContent><DialogHeader><DialogTitle>Eigenschaft bearbeiten</DialogTitle></DialogHeader><div className="grid gap-2"><label htmlFor="property-name">Name</label><Input id="property-name" value={name} onChange={(event) => setName(event.target.value)} /><p className="text-sm text-muted-foreground">Typ: {property.type}</p>{hasOptions && <><p className="text-sm">Optionen (gelöschte Optionen werden aus allen Einträgen entfernt)</p>{options.map((option, index) => <div className="flex gap-2" key={option.id ?? `new-${index}`}><input aria-label={`Farbe für ${option.label || 'Option'}`} type="color" value={option.color ?? '#94a3b8'} onChange={(event) => setOptions(options.map((item, i) => i === index ? { ...item, color: event.target.value } : item))} /><Input aria-label="Optionsname" value={option.label} onChange={(event) => setOptions(options.map((item, i) => i === index ? { ...item, label: event.target.value } : item))} /><Button type="button" variant="ghost" onClick={() => setOptions(options.filter((_, i) => i !== index))}>Löschen</Button></div>)}<Button type="button" variant="outline" onClick={() => setOptions([...options, { label: '', color: null }])}>Option hinzufügen</Button></>}</div><DialogFooter><Button disabled={!name.trim() || (hasOptions && options.some((option) => !option.label.trim()))} onClick={() => onSave(property, name, hasOptions ? options : undefined)}>Speichern</Button></DialogFooter></DialogContent></Dialog>;
}

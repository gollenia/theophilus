import { useEffect, useState } from 'react';

import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import type { CollectionProperty } from './types';

export function EditPropertyDialog({ open, property, onOpenChange, onSave }: { open: boolean; property: CollectionProperty | null; onOpenChange: (open: boolean) => void; onSave: (property: CollectionProperty, name: string) => void }) {
    const [name, setName] = useState('');
    useEffect(() => setName(property?.name ?? ''), [property]);
    if (!property) return null;
    return <Dialog open={open} onOpenChange={onOpenChange}><DialogContent><DialogHeader><DialogTitle>Eigenschaft bearbeiten</DialogTitle></DialogHeader><div className="grid gap-2"><label className="text-sm font-medium" htmlFor="property-name">Name</label><Input id="property-name" value={name} onChange={(event) => setName(event.target.value)} /><p className="text-sm text-muted-foreground">Typ: {property.type}</p></div><DialogFooter><Button onClick={() => onSave(property, name)}>Speichern</Button></DialogFooter></DialogContent></Dialog>;
}

import { useState, type FormEvent } from 'react';
import { Plus, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import type { PropertyType } from './types';

export function AddPropertyDialog({ open, onOpenChange, onSubmit }: { open: boolean; onOpenChange: (open: boolean) => void; onSubmit: (data: { name: string; type: PropertyType; options: string[] }) => void }) {
    const [name, setName] = useState(''); const [type, setType] = useState<PropertyType>('text'); const [options, setOptions] = useState(['']);
    function submit(event: FormEvent): void { event.preventDefault(); onSubmit({ name, type, options: options.filter(Boolean) }); setName(''); setType('text'); setOptions(['']); }
    return <Dialog open={open} onOpenChange={onOpenChange}><DialogContent><DialogHeader><DialogTitle>Property hinzufügen</DialogTitle></DialogHeader><form className="grid gap-4" onSubmit={submit}><Input autoFocus placeholder="Name" value={name} onChange={(event) => setName(event.target.value)} /><Select value={type} onValueChange={(value) => setType(value as PropertyType)}><SelectTrigger className="w-full"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="text">Text</SelectItem><SelectItem value="number">Zahl</SelectItem><SelectItem value="date">Datum</SelectItem><SelectItem value="boolean">Checkbox</SelectItem><SelectItem value="select">Select</SelectItem></SelectContent></Select>{type === 'select' && <div className="grid gap-2">{options.map((option, index) => <div className="flex gap-2" key={index}><Input placeholder="Option" value={option} onChange={(event) => setOptions(options.map((item, itemIndex) => itemIndex === index ? event.target.value : item))} />{options.length > 1 && <Button size="icon-sm" type="button" variant="ghost" onClick={() => setOptions(options.filter((_, itemIndex) => itemIndex !== index))}><X /></Button>}</div>)}<Button size="sm" type="button" variant="outline" onClick={() => setOptions([...options, ''])}><Plus />Option</Button></div>}<DialogFooter><Button type="submit">Hinzufügen</Button></DialogFooter></form></DialogContent></Dialog>;
}

import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import type { LucideIcon } from 'lucide-react';
import type { CollectionProperty } from './table/types';

export function PropertyChoicePopover({ icon: Icon, label, placeholder, emptyMessage, properties, selectedId, pending, onChange }: { icon: LucideIcon; label: string; placeholder: string; emptyMessage: string; properties: CollectionProperty[]; selectedId?: number; pending: boolean; onChange: (id: string) => void }) {
    return <Popover><PopoverTrigger asChild><Button type="button" size="icon-sm" variant="ghost" aria-label={label} title={label} disabled={pending}><Icon /></Button></PopoverTrigger><PopoverContent align="end" className="w-72"><p className="text-sm font-medium">{label}</p>{properties.length ? <Select value={selectedId?.toString() ?? ''} onValueChange={onChange} disabled={pending}><SelectTrigger className="w-full" aria-label={label}><SelectValue placeholder={placeholder} /></SelectTrigger><SelectContent>{properties.map((property) => <SelectItem key={property.id} value={String(property.id)}>{property.name}</SelectItem>)}</SelectContent></Select> : <p className="text-sm text-muted-foreground">{emptyMessage}</p>}</PopoverContent></Popover>;
}

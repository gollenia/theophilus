import { format, parseISO } from 'date-fns';
import { CalendarIcon, X } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Calendar } from '@/components/ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';

export function DateEditor({ value, onSave, onClose }: { value: string | null; onSave: (value: string | null) => void; onClose: (save?: boolean) => void }) {
    const date = value ? parseISO(value) : undefined;
    return <Popover defaultOpen onOpenChange={(open) => { if (!open) onClose(false); }}><PopoverTrigger asChild><Button className="h-full w-full justify-start rounded-none border-0 font-normal" variant="ghost"><CalendarIcon />{date ? format(date, 'dd.MM.yyyy') : 'Datum wählen'}</Button></PopoverTrigger><PopoverContent align="start" onPointerDownOutside={(event) => event.preventDefault()}><Calendar mode="single" selected={date} onSelect={(selected) => { if (selected) { onSave(format(selected, 'yyyy-MM-dd')); onClose(); } }} />{date && <Button className="w-full" size="sm" variant="ghost" onClick={() => { onSave(null); onClose(); }}><X />Datum löschen</Button>}</PopoverContent></Popover>;
}

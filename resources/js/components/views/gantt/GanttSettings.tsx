import { Settings2 } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Popover, PopoverContent, PopoverTitle, PopoverTrigger } from '@/components/ui/popover';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import type { CollectionProperty } from '@/components/views/table/types';
import type { GanttSettings as Settings } from './ganttRange';

type Props = {
    settings: Settings;
    properties: CollectionProperty[];
    pending: boolean;
    onSave: (settings: Settings) => void;
};

export function GanttSettings({ settings, properties, pending, onSave }: Props) {
    const [open, setOpen] = useState(false);
    const [draft, setDraft] = useState<Settings>(settings);
    const invalidRange = Boolean(draft.range_start && draft.range_end && draft.range_start > draft.range_end);
    const propertyItems = Object.fromEntries(properties.map((property) => [String(property.id), property.name]));
    return (
        <Popover
            open={open}
            onOpenChange={(next) => {
                setOpen(next);
                if (next) setDraft(settings);
            }}
        >
            <PopoverTrigger
                render={
                    <Button
                        type="button"
                        size="icon-sm"
                        variant="ghost"
                        aria-label="Gantt-Einstellungen"
                        title="Gantt-Einstellungen"
                    >
                        <Settings2 />
                    </Button>
                }
            />
            <PopoverContent align="end" className="w-80 max-h-[80vh] overflow-y-auto">
                <PopoverTitle>Gantt-Einstellungen</PopoverTitle>
                {(['start_property_id', 'end_property_id'] as const).map((field) => (
                    <div className="grid gap-2" key={field}>
                        <Label>
                            {field === 'start_property_id' ? 'Startdatum der Einträge' : 'Enddatum der Einträge'}
                        </Label>
                        <Select
                            items={propertyItems}
                            value={draft[field]?.toString() ?? null}
                            onValueChange={(value) => {
                                if (value) setDraft({ ...draft, [field]: Number(value) });
                            }}
                        >
                            <SelectTrigger
                                className="w-full"
                                aria-label={
                                    field === 'start_property_id' ? 'Startdatum der Einträge' : 'Enddatum der Einträge'
                                }
                            >
                                <SelectValue placeholder="Datums-Property auswählen" />
                            </SelectTrigger>
                            <SelectContent>
                                {properties.map((property) => (
                                    <SelectItem key={property.id} value={String(property.id)}>
                                        {property.name}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </div>
                ))}
                <div className="grid gap-2">
                    <Label htmlFor="gantt-range-start">
                        Zeitraum von <span className="text-muted-foreground">(leer = automatisch)</span>
                    </Label>
                    <Input
                        id="gantt-range-start"
                        type="date"
                        value={draft.range_start ?? ''}
                        onChange={(event) => setDraft({ ...draft, range_start: event.target.value || null })}
                    />
                </div>
                <div className="grid gap-2">
                    <Label htmlFor="gantt-range-end">
                        Zeitraum bis <span className="text-muted-foreground">(leer = automatisch)</span>
                    </Label>
                    <Input
                        id="gantt-range-end"
                        type="date"
                        value={draft.range_end ?? ''}
                        onChange={(event) => setDraft({ ...draft, range_end: event.target.value || null })}
                    />
                    {invalidRange && <p className="text-sm text-destructive">Das Ende muss nach dem Beginn liegen.</p>}
                </div>
                <div className="grid gap-2">
                    <Label>Sichtbarer Zeitraum</Label>
                    <Select
                        value={String(draft.visible_months ?? 'auto')}
                        items={{
                            auto: 'Automatisch',
                            '1': '1 Monat',
                            '3': '3 Monate',
                            '6': '6 Monate',
                            '12': '1 Jahr',
                            '120': '10 Jahre',
                            '1200': '100 Jahre',
                            '12000': '1000 Jahre',
                        }}
                        onValueChange={(value) => {
                            if (value) setDraft({ ...draft, visible_months: value === 'auto' ? null : Number(value) });
                        }}
                    >
                        <SelectTrigger aria-label="Sichtbarer Zeitraum" className="w-full">
                            <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="auto">Automatisch</SelectItem>
                            <SelectItem value="1">1 Monat</SelectItem>
                            <SelectItem value="3">3 Monate</SelectItem>
                            <SelectItem value="6">6 Monate</SelectItem>
                            <SelectItem value="12">1 Jahr</SelectItem>
                            <SelectItem value="120">10 Jahre</SelectItem>
                            <SelectItem value="1200">100 Jahre</SelectItem>
                            <SelectItem value="12000">1000 Jahre</SelectItem>
                        </SelectContent>
                    </Select>
                </div>
                <div className="grid gap-2">
                    <Label>Position beim Öffnen</Label>
                    <Select
                        value={draft.initial_position ?? 'start'}
                        items={{ start: 'Anfang', today: 'Heute' }}
                        onValueChange={(value) => {
                            if (value === 'start' || value === 'today') setDraft({ ...draft, initial_position: value });
                        }}
                    >
                        <SelectTrigger aria-label="Position beim Öffnen" className="w-full">
                            <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="start">Anfang</SelectItem>
                            <SelectItem value="today">Heute</SelectItem>
                        </SelectContent>
                    </Select>
                </div>
                <Button
                    type="button"
                    disabled={pending || invalidRange}
                    onClick={() => {
                        onSave({
                            ...draft,
                            range_start: draft.range_start ?? null,
                            range_end: draft.range_end ?? null,
                            visible_months: draft.visible_months ?? null,
                            initial_position: draft.initial_position ?? 'start',
                        });
                        setOpen(false);
                    }}
                >
                    Speichern
                </Button>
            </PopoverContent>
        </Popover>
    );
}

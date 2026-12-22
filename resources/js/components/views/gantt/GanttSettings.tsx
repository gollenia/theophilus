import { Settings2 } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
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
    const { t: tView } = useTranslation('collections');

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
                        aria-label={tView('ganttSettings')}
                        title={tView('ganttSettings')}
                    >
                        <Settings2 />
                    </Button>
                }
            />
            <PopoverContent align="end" className="w-80 max-h-[80vh] overflow-y-auto">
                <PopoverTitle>{tView('ganttSettings')}</PopoverTitle>
                {(['start_property_id', 'end_property_id'] as const).map((field) => (
                    <div className="grid gap-2" key={field}>
                        <Label>{field === 'start_property_id' ? tView('startProperty') : tView('endProperty')}</Label>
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
                                    field === 'start_property_id' ? tView('startProperty') : tView('endProperty')
                                }
                            >
                                <SelectValue placeholder={tView('chooseDateProperty')} />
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
                        {tView('rangeStart')} <span className="text-muted-foreground">{tView('autoHint')}</span>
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
                        {tView('rangeEnd')} <span className="text-muted-foreground">{tView('autoHint')}</span>
                    </Label>
                    <Input
                        id="gantt-range-end"
                        type="date"
                        value={draft.range_end ?? ''}
                        onChange={(event) => setDraft({ ...draft, range_end: event.target.value || null })}
                    />
                    {invalidRange && <p className="text-sm text-destructive">{tView('endAfterStart')}</p>}
                </div>
                <div className="grid gap-2">
                    <Label>{tView('visibleRange')}</Label>
                    <Select
                        value={String(draft.visible_months ?? 'auto')}
                        items={{
                            auto: tView('automatic'),
                            '1': tView('month'),
                            '3': tView('threeMonths'),
                            '6': tView('sixMonths'),
                            '12': tView('yearRange'),
                            '120': tView('decade'),
                            '1200': tView('century'),
                            '12000': tView('millennium'),
                        }}
                        onValueChange={(value) => {
                            if (value) setDraft({ ...draft, visible_months: value === 'auto' ? null : Number(value) });
                        }}
                    >
                        <SelectTrigger aria-label={tView('visibleRange')} className="w-full">
                            <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="auto">{tView('automatic')}</SelectItem>
                            <SelectItem value="1">{tView('month')}</SelectItem>
                            <SelectItem value="3">{tView('threeMonths')}</SelectItem>
                            <SelectItem value="6">{tView('sixMonths')}</SelectItem>
                            <SelectItem value="12">{tView('yearRange')}</SelectItem>
                            <SelectItem value="120">{tView('decade')}</SelectItem>
                            <SelectItem value="1200">{tView('century')}</SelectItem>
                            <SelectItem value="12000">{tView('millennium')}</SelectItem>
                        </SelectContent>
                    </Select>
                </div>
                <div className="grid gap-2">
                    <Label>{tView('initialPosition')}</Label>
                    <Select
                        value={draft.initial_position ?? 'start'}
                        items={{ start: tView('start'), today: tView('today') }}
                        onValueChange={(value) => {
                            if (value === 'start' || value === 'today') setDraft({ ...draft, initial_position: value });
                        }}
                    >
                        <SelectTrigger aria-label={tView('initialPosition')} className="w-full">
                            <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="start">{tView('start')}</SelectItem>
                            <SelectItem value="today">{tView('today')}</SelectItem>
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
                    {tView('save')}
                </Button>
            </PopoverContent>
        </Popover>
    );
}

import {
    CalendarDays,
    ChartGantt,
    Columns3,
    LayoutGrid,
    List,
    ListTree,
    Map as MapIcon,
    Plus,
    Table2,
} from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';

export function AddCollectionView({
    hasCards,
    hasBoard,
    hasTimeline,
    hasMap,
    hasCalendar,
    hasGantt,
    pending,
    onAddCards,
    onAddBoard,
    onAddTimeline,
    onAddMap,
    onAddCalendar,
    onAddGantt,
}: {
    hasCards: boolean;
    hasBoard: boolean;
    hasTimeline: boolean;
    hasMap: boolean;
    hasCalendar: boolean;
    hasGantt: boolean;
    pending: boolean;
    onAddCards: () => void;
    onAddBoard: () => void;
    onAddTimeline: () => void;
    onAddMap: () => void;
    onAddCalendar: () => void;
    onAddGantt: () => void;
}) {
    const [open, setOpen] = useState(false);
    const choices = [
        { label: 'Tabelle', icon: Table2, disabled: true, reason: 'Bereits vorhanden' },
        {
            label: 'Board',
            icon: Columns3,
            disabled: hasBoard || pending,
            reason: hasBoard ? 'Bereits vorhanden' : undefined,
            action: onAddBoard,
        },
        {
            label: 'Karten',
            icon: LayoutGrid,
            disabled: hasCards || pending,
            reason: hasCards ? 'Bereits vorhanden' : undefined,
            action: onAddCards,
        },
        {
            label: 'Timeline',
            icon: ListTree,
            disabled: hasTimeline || pending,
            reason: hasTimeline ? 'Bereits vorhanden' : undefined,
            action: onAddTimeline,
            onAddMap,
        },
        {
            label: 'Gantt',
            icon: ChartGantt,
            disabled: hasGantt || pending,
            reason: hasGantt ? 'Bereits vorhanden' : undefined,
            action: onAddGantt,
        },
        {
            label: 'Kalender',
            icon: CalendarDays,
            disabled: hasCalendar || pending,
            reason: hasCalendar ? 'Bereits vorhanden' : undefined,
            action: onAddCalendar,
        },
        {
            label: 'Karte',
            icon: MapIcon,
            disabled: hasMap || pending,
            reason: hasMap ? 'Bereits vorhanden' : undefined,
            action: onAddMap,
        },
        { label: 'Liste', icon: List, disabled: true, reason: 'Noch nicht verfügbar' },
    ];
    return (
        <Popover open={open} onOpenChange={setOpen}>
            <PopoverTrigger
                render={
                    <Button type="button" size="icon-sm" variant="ghost" aria-label="Ansicht hinzufügen">
                        <Plus />
                    </Button>
                }
            />
            <PopoverContent align="start" className="w-auto max-w-[calc(100vw-2rem)] space-y-3">
                <p className="text-sm font-medium">Neue Ansicht hinzufügen</p>
                <div className="grid grid-cols-4 gap-1">
                    {choices.map(({ label, icon: Icon, disabled, reason, action }) => (
                        <button
                            key={label}
                            type="button"
                            disabled={disabled}
                            title={reason}
                            onClick={() => {
                                setOpen(false);
                                action?.();
                            }}
                            className="flex h-16 w-18 flex-col items-center justify-center gap-1 rounded-md text-sm hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-40"
                        >
                            <Icon aria-hidden="true" className="size-5" />
                            <span>{label}</span>
                        </button>
                    ))}
                </div>
            </PopoverContent>
        </Popover>
    );
}

import {
    CalendarDays,
    ChartGantt,
    Columns3,
    LayoutDashboard,
    LayoutGrid,
    List,
    ListChecks,
    ListTree,
    Map as MapIcon,
    Plus,
    Table2,
} from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';

export function AddCollectionView({
    hasMatching,
    onAddMatching,
    hasDashboard,
    onAddDashboard,
    hasList,
    onAddList,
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
    hasMatching: boolean;
    onAddMatching: () => void;
    hasDashboard: boolean;
    onAddDashboard: () => void;
    hasList: boolean;
    onAddList: () => void;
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
    const { t: tView } = useTranslation('collections');

    const [open, setOpen] = useState(false);
    const choices = [
        { label: 'table' as const, icon: Table2, disabled: true, reason: tView('exists') },
        {
            label: 'board' as const,
            icon: Columns3,
            disabled: hasBoard || pending,
            reason: hasBoard ? tView('exists') : undefined,
            action: onAddBoard,
        },
        {
            label: 'cards' as const,
            icon: LayoutGrid,
            disabled: hasCards || pending,
            reason: hasCards ? tView('exists') : undefined,
            action: onAddCards,
        },
        {
            label: 'timeline' as const,
            icon: ListTree,
            disabled: hasTimeline || pending,
            reason: hasTimeline ? tView('exists') : undefined,
            action: onAddTimeline,
            onAddMap,
        },
        {
            label: 'gantt' as const,
            icon: ChartGantt,
            disabled: hasGantt || pending,
            reason: hasGantt ? tView('exists') : undefined,
            action: onAddGantt,
        },
        {
            label: 'calendar' as const,
            icon: CalendarDays,
            disabled: hasCalendar || pending,
            reason: hasCalendar ? tView('exists') : undefined,
            action: onAddCalendar,
        },
        {
            label: 'map' as const,
            icon: MapIcon,
            disabled: hasMap || pending,
            reason: hasMap ? tView('exists') : undefined,
            action: onAddMap,
        },
        {
            label: 'list' as const,
            icon: List,
            disabled: hasList || pending,
            reason: hasList ? tView('exists') : undefined,
            action: onAddList,
        },
        {
            label: 'matching' as const,
            icon: ListChecks,
            disabled: hasMatching || pending,
            reason: hasMatching ? tView('exists') : undefined,
            action: onAddMatching,
        },
        {
            label: 'dashboard' as const,
            icon: LayoutDashboard,
            disabled: hasDashboard || pending,
            reason: hasDashboard ? tView('exists') : undefined,
            action: onAddDashboard,
        },
    ];
    return (
        <Popover open={open} onOpenChange={setOpen}>
            <PopoverTrigger
                render={
                    <Button type="button" size="icon-sm" variant="ghost" aria-label={tView('addView')}>
                        <Plus />
                    </Button>
                }
            />
            <PopoverContent align="start" className="w-auto max-w-[calc(100vw-2rem)] space-y-3">
                <p className="text-sm font-medium">{tView('addNewView')}</p>
                <div className="grid w-88 max-w-full grid-cols-3 gap-1">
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
                            className="flex min-h-16 min-w-0 flex-col items-center justify-center gap-1 rounded-md text-sm hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-40"
                        >
                            <Icon aria-hidden="true" className="size-5" />
                            <span className="max-w-full wrap-anywhere">{tView(label)}</span>
                        </button>
                    ))}
                </div>
            </PopoverContent>
        </Popover>
    );
}

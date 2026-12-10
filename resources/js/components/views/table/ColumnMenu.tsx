import { ArrowDown, ArrowUp, Settings2, SquareArrowLeftExit, SquareArrowRightExit, Trash2 } from 'lucide-react';
import { type ReactNode, useRef } from 'react';
import { ContextMenu, ContextMenuContent, ContextMenuItem, ContextMenuTrigger } from '@/components/ui/context-menu';

export function ColumnMenu({
    canEdit,
    sortable,
    sorting,
    titleColumn,
    onEdit,
    onSort,
    onInsert,
    onDelete,
    children,
}: {
    canEdit: boolean;
    sortable: boolean;
    sorting: boolean;
    titleColumn: boolean;
    onEdit: () => void;
    onSort: (direction: 'asc' | 'desc') => void;
    onInsert: (side: 'left' | 'right', anchor: HTMLElement) => void;
    onDelete?: () => void;
    children: ReactNode;
}) {
    const anchorRef = useRef<HTMLDivElement>(null);
    const insert = (side: 'left' | 'right') => {
        if (anchorRef.current) onInsert(side, anchorRef.current);
    };
    const actions = [
        { label: 'Bearbeiten', icon: Settings2, disabled: !canEdit, run: onEdit },
        {
            label: 'Aufsteigend sortieren',
            icon: ArrowUp,
            disabled: !canEdit || !sortable || sorting,
            run: () => onSort('asc'),
        },
        {
            label: 'Absteigend sortieren',
            icon: ArrowDown,
            disabled: !canEdit || !sortable || sorting,
            run: () => onSort('desc'),
        },
        {
            label: 'Property links einfügen',
            icon: SquareArrowLeftExit,
            disabled: !canEdit || titleColumn,
            run: () => insert('left'),
        },
        {
            label: 'Property rechts einfügen',
            icon: SquareArrowRightExit,
            disabled: !canEdit,
            run: () => insert('right'),
        },
    ];
    return (
        <ContextMenu>
            <ContextMenuTrigger ref={anchorRef} className="flex w-full min-w-0 items-center gap-1">
                {children}
            </ContextMenuTrigger>
            <ContextMenuContent>
                {actions.map(({ label, icon: Icon, disabled, run }) => (
                    <ContextMenuItem key={label} disabled={disabled} onClick={() => window.setTimeout(run, 0)}>
                        <Icon />
                        {label}
                    </ContextMenuItem>
                ))}
                {onDelete && (
                    <ContextMenuItem
                        variant="destructive"
                        disabled={!canEdit}
                        onClick={() => window.setTimeout(onDelete, 0)}
                    >
                        <Trash2 />
                        Löschen
                    </ContextMenuItem>
                )}
            </ContextMenuContent>
        </ContextMenu>
    );
}

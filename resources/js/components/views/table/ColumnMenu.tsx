import { ArrowDown, ArrowUp, Settings2, SquareArrowLeftExit, SquareArrowRightExit, Trash2 } from 'lucide-react';
import { type ReactNode, useRef } from 'react';
import { useTranslation } from 'react-i18next';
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
    const { t: tView } = useTranslation('collections');

    const anchorRef = useRef<HTMLDivElement>(null);
    const insert = (side: 'left' | 'right') => {
        if (anchorRef.current) onInsert(side, anchorRef.current);
    };
    const actions = [
        { label: 'edit' as const, icon: Settings2, disabled: !canEdit, run: onEdit },
        {
            label: 'sortAscending' as const,
            icon: ArrowUp,
            disabled: !canEdit || !sortable || sorting,
            run: () => onSort('asc'),
        },
        {
            label: 'sortDescending' as const,
            icon: ArrowDown,
            disabled: !canEdit || !sortable || sorting,
            run: () => onSort('desc'),
        },
        {
            label: 'insertLeft' as const,
            icon: SquareArrowLeftExit,
            disabled: !canEdit || titleColumn,
            run: () => insert('left'),
        },
        {
            label: 'insertRight' as const,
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
                        {tView(label)}
                    </ContextMenuItem>
                ))}
                {onDelete && (
                    <ContextMenuItem
                        variant="destructive"
                        disabled={!canEdit}
                        onClick={() => window.setTimeout(onDelete, 0)}
                    >
                        <Trash2 />
                        {tView('delete')}
                    </ContextMenuItem>
                )}
            </ContextMenuContent>
        </ContextMenu>
    );
}

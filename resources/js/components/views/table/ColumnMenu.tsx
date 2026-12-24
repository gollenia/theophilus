import {
    ArrowDown,
    ArrowUp,
    Eye,
    EyeOff,
    Pin,
    PinOff,
    Settings2,
    SquareArrowLeftExit,
    SquareArrowRightExit,
    Trash2,
} from 'lucide-react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { ContextMenu, ContextMenuContent, ContextMenuItem, ContextMenuTrigger } from '@/components/ui/context-menu';
import { ControlTooltip } from '@/components/ui/tooltip';

export function ColumnMenu({
    canEdit,
    sortable,
    sorting,
    titleColumn,
    columnName,
    onEdit,
    onSort,
    onInsert,
    onDelete,
    children,
}: {
    canEdit: boolean;
    sortable: boolean;
    sorting: boolean;
    columnName?: { name: string; hidden: boolean; toggle: () => void };
    titleColumn?: { pinned: boolean; toggle: () => void };
    onEdit: () => void;
    onSort: (direction: 'asc' | 'desc') => void;
    onInsert: (side: 'left' | 'right') => void;
    onDelete?: () => void;
    children: ReactNode;
}) {
    const { t: tView } = useTranslation('collections');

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
            disabled: !canEdit || !!titleColumn,
            run: () => onInsert('left'),
        },
        {
            label: 'insertRight' as const,
            icon: SquareArrowRightExit,
            disabled: !canEdit,
            run: () => onInsert('right'),
        },
    ];
    return (
        <ContextMenu>
            <ContextMenuTrigger className="flex w-full min-w-0 items-center gap-1">
                {columnName?.hidden ? (
                    <ControlTooltip label={columnName.name}>
                        <span className="flex w-full min-w-0 items-center gap-1">{children}</span>
                    </ControlTooltip>
                ) : (
                    children
                )}
            </ContextMenuTrigger>
            <ContextMenuContent>
                {columnName && (
                    <ContextMenuItem disabled={!canEdit} onClick={columnName.toggle}>
                        {columnName.hidden ? <Eye aria-hidden="true" /> : <EyeOff aria-hidden="true" />}
                        {tView(columnName.hidden ? 'showColumnName' : 'hideColumnName')}
                    </ContextMenuItem>
                )}
                {titleColumn && (
                    <ContextMenuItem onClick={titleColumn.toggle}>
                        {titleColumn.pinned ? <PinOff aria-hidden="true" /> : <Pin aria-hidden="true" />}
                        {tView(titleColumn.pinned ? 'unpinTitleColumn' : 'pinTitleColumn')}
                    </ContextMenuItem>
                )}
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

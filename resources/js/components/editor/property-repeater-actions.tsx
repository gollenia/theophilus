import { ArrowDown, ArrowUp, Copy, Pencil, Plus, Trash2 } from 'lucide-react';
import { type ReactElement, type ReactNode, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import {
    ContextMenu,
    ContextMenuContent,
    ContextMenuItem,
    ContextMenuSeparator,
    ContextMenuTrigger,
} from '@/components/ui/context-menu';
import { RepeaterEditor, type RowAction, type SaveRows } from '@/components/views/table/cells/RepeaterEditor';
import { move, type RepeaterRow } from '@/components/views/table/repeater';
import type { CollectionEntry, CollectionProperty } from '@/components/views/table/types';
import type { repeaterActions } from './property-display';

type Removal = { index: number; entry: CollectionEntry; property: CollectionProperty; rows: RepeaterRow[] };

export function PropertyRepeaterActions({
    entry,
    properties,
    property,
    onSave,
    rows,
    actions,
    children,
}: {
    entry: CollectionEntry;
    properties: CollectionProperty[];
    property: CollectionProperty;
    onSave?: SaveRows;
    rows: RepeaterRow[];
    actions: ReturnType<typeof repeaterActions>;
    children: (wrap: (row: ReactElement, index: number) => ReactElement) => ReactNode;
}) {
    const { t } = useTranslation('collections');
    const [action, setAction] = useState<RowAction | null>(null);
    const [removing, setRemoving] = useState<Removal | null>(null);
    const [pending, setPending] = useState(false);
    const [error, setError] = useState('');
    const revision = entry.property_values.find((v) => v.property_id === property.id)?.revision;
    async function persist(original: CollectionEntry, schema: CollectionProperty, next: RepeaterRow[]) {
        if (!onSave || pending) return;
        setPending(true);
        setError('');
        try {
            await onSave(original, schema, next);
        } catch (e) {
            setError(e instanceof Error ? e.message : t('changeFailed'));
        } finally {
            setPending(false);
            setRemoving(null);
        }
    }
    function wrap(row: ReactElement, index: number) {
        if (!actions.edit || !onSave || pending) return row;
        return (
            <ContextMenu key={`${revision}-${index}`}>
                <ContextMenuTrigger
                    render={row}
                    tabIndex={0}
                    className="focus-visible:outline-2 focus-visible:outline-ring"
                />
                <ContextMenuContent className="w-48 [&_[role=menuitem]]:min-h-10">
                    <ContextMenuItem
                        onClick={() => {
                            setError('');
                            setAction({ type: 'edit', index });
                        }}
                    >
                        <Pencil />
                        {t('edit')}
                    </ContextMenuItem>
                    {actions.duplicate && (
                        <ContextMenuItem
                            onClick={() => {
                                setError('');
                                setAction({ type: 'duplicate', index });
                            }}
                        >
                            <Copy />
                            {t('duplicate')}
                        </ContextMenuItem>
                    )}
                    <ContextMenuSeparator />
                    <ContextMenuItem
                        disabled={index === 0}
                        onClick={() => void persist(entry, property, move(rows, index, -1))}
                    >
                        <ArrowUp />
                        {t('repeater.up')}
                    </ContextMenuItem>
                    <ContextMenuItem
                        disabled={index === rows.length - 1}
                        onClick={() => void persist(entry, property, move(rows, index, 1))}
                    >
                        <ArrowDown />
                        {t('repeater.down')}
                    </ContextMenuItem>
                    <ContextMenuSeparator />
                    <ContextMenuItem
                        variant="destructive"
                        onClick={() => setRemoving({ index, entry, property, rows })}
                    >
                        <Trash2 />
                        {t('delete')}
                    </ContextMenuItem>
                </ContextMenuContent>
            </ContextMenu>
        );
    }
    return (
        <>
            {children(wrap)}
            {error && (
                <p role="alert" className="text-sm text-destructive">
                    {error}
                </p>
            )}
            {actions.add && onSave && (
                <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    disabled={pending}
                    className="mt-2 text-muted-foreground max-sm:h-11 print:hidden"
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => {
                        setError('');
                        setAction({ type: 'add' });
                    }}
                >
                    <Plus />
                    {t('repeater.newRow')}
                </Button>
            )}
            {action && onSave && actions[action.type] && (
                <RepeaterEditor
                    rowAction={action}
                    entry={entry}
                    properties={properties}
                    property={property}
                    onSave={onSave}
                    onClose={() => setAction(null)}
                />
            )}
            {removing && actions.edit && onSave && (
                <ConfirmDialog
                    title={t('deleteEntry')}
                    description={t('repeater.remove', { count: removing.index + 1 })}
                    confirmLabel={t('delete')}
                    onCancel={() => setRemoving(null)}
                    onConfirm={() =>
                        persist(
                            removing.entry,
                            removing.property,
                            removing.rows.filter((_, i) => i !== removing.index),
                        )
                    }
                />
            )}
        </>
    );
}

import { Link } from '@inertiajs/react';
import { GripVertical, type LucideIcon, SquareArrowUpRightExit } from 'lucide-react';
import { Input } from '@/components/ui/input';
import type { Widget } from './dashboardTypes';
import { WidgetHeader } from './WidgetHeader';
import { WidgetIcon, WidgetTitle } from './WidgetTitle';

export type WidgetHeaderOptions = {
    defaultTitle: string;
    icon?: LucideIcon;
    selectableIcon?: boolean;
    editableTitle?: boolean;
    visible?: boolean;
    divider?: boolean;
    getTitle?: (name?: string) => string;
};

export function WorkspaceWidgetHeader({
    widget,
    editing,
    options,
    title,
    collectionUrl,
    change,
    onRemove,
    onSelectIcon,
}: {
    widget: Widget;
    editing: boolean;
    options: WidgetHeaderOptions;
    title?: string;
    collectionUrl?: string;
    change: (id: string, updates: Partial<Widget>) => void;
    onRemove: () => void;
    onSelectIcon: () => void;
}) {
    if (!editing && options.visible === false) return null;
    const label = title ?? (widget.title?.trim() || options.defaultTitle);
    const icon = (
        <WidgetIcon widget={widget} icon={options.icon} selectable={options.selectableIcon} className="size-5" />
    );
    return (
        <WidgetHeader divider={options.divider !== false}>
            {editing ? (
                <div className="flex min-w-0 items-center gap-2">
                    <span
                        className="widget-handle flex h-4 w-3 shrink-0 cursor-grab items-center justify-center rounded-xs border border-border bg-border text-muted-foreground"
                        aria-hidden="true"
                    >
                        <GripVertical className="size-2.5" />
                    </span>
                    {options.selectableIcon ? (
                        <>
                            <button
                                type="button"
                                className="flex size-8 shrink-0 items-center justify-center rounded-md hover:bg-accent"
                                aria-label="Widget-Icon auswählen"
                                onClick={onSelectIcon}
                            >
                                {widget.icon ? icon : '+'}
                            </button>
                            {widget.icon && (
                                <button
                                    type="button"
                                    aria-label="Widget-Icon entfernen"
                                    className="text-xs text-muted-foreground"
                                    onClick={() => change(widget.id, { icon: null, icon_type: null })}
                                >
                                    ×
                                </button>
                            )}
                        </>
                    ) : (
                        icon
                    )}
                    {options.editableTitle !== false ? (
                        <Input
                            aria-label="Widgetüberschrift"
                            maxLength={255}
                            className="h-8 bg-background"
                            value={widget.title ?? options.defaultTitle}
                            onChange={(event) => change(widget.id, { title: event.target.value })}
                        />
                    ) : (
                        options.visible !== false && <span className="truncate text-sm font-medium">{label}</span>
                    )}
                </div>
            ) : (
                <WidgetTitle widget={widget} title={label} icon={options.icon} selectable={options.selectableIcon} />
            )}
            {editing && (
                <button type="button" className="text-xs text-destructive" onClick={onRemove}>
                    Entfernen
                </button>
            )}
            {!editing && collectionUrl && (
                <Link
                    href={collectionUrl}
                    aria-label="Sammlung öffnen"
                    title="Sammlung öffnen"
                    className="rounded-md p-1 text-muted-foreground hover:bg-accent hover:text-foreground"
                >
                    <SquareArrowUpRightExit className="size-4" />
                </Link>
            )}
        </WidgetHeader>
    );
}

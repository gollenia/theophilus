import { type LucideIcon, Trash2 } from 'lucide-react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import type { Widget } from './dashboardTypes';
import { WidgetHeader } from './WidgetHeader';
import { WidgetIcon, WidgetTitle } from './WidgetTitle';
import { resolveWidgetTitle } from './widgetTitleUtils';

export type WidgetHeaderOptions = {
    defaultTitle: string;
    icon?: LucideIcon;
    visible?: boolean;
    divider?: boolean;
    getTitle?: (name?: string) => string;
};

export function WorkspaceWidgetHeader({
    widget,
    editing,
    options,
    title,
    onRemove,
    action,
}: {
    widget: Widget;
    editing: boolean;
    options: WidgetHeaderOptions;
    title?: string;
    onRemove: () => void;
    action?: ReactNode;
}) {
    const { t: tDash } = useTranslation('dashboard');

    const showTitle = widget.show_title ?? options.visible !== false;
    if (!showTitle && editing) {
        return (
            <button
                type="button"
                aria-label={tDash('removeWidget')}
                title={tDash('removeWidget')}
                className="widget-remove absolute top-3 right-4 z-20 rounded-md p-1 text-destructive hover:bg-accent"
                onClick={onRemove}
            >
                <Trash2 aria-hidden="true" className="size-4" />
            </button>
        );
    }
    if (!showTitle && !action) return null;
    const label = resolveWidgetTitle(widget.title, title ?? options.defaultTitle);
    const icon = widget.show_border !== false && <WidgetIcon widget={widget} icon={options.icon} className="size-5" />;
    return (
        <WidgetHeader divider={widget.show_border !== false && options.divider !== false}>
            {showTitle &&
                (editing ? (
                    <div className="flex min-w-0 items-center gap-2">
                        {icon}
                        <span
                            className={`truncate ${widget.show_border === false ? 'text-xl font-bold' : 'text-sm font-medium'}`}
                        >
                            {label}
                        </span>
                    </div>
                ) : (
                    <div className="min-w-0 flex-1 basis-32">
                        <WidgetTitle widget={widget} title={label} icon={options.icon} />
                    </div>
                ))}
            {editing && (
                <button
                    type="button"
                    aria-label={tDash('removeWidget')}
                    title={tDash('removeWidget')}
                    className="widget-remove relative z-20 rounded-md p-1 text-destructive hover:bg-accent"
                    onClick={onRemove}
                >
                    <Trash2 aria-hidden="true" className="size-4" />
                </button>
            )}
            {!editing && action && <div className="ml-auto flex shrink-0 items-center gap-1">{action}</div>}
        </WidgetHeader>
    );
}

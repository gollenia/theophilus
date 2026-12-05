import { cn } from 'cn';
import type { LucideIcon } from 'lucide-react';
import ArticleIcon from '@/components/tree/ArticleIcon';
import type { Widget } from './dashboardTypes';

export function WidgetIcon({
    widget,
    icon: Icon,
    selectable,
    className,
}: {
    widget: Widget;
    icon?: LucideIcon;
    selectable?: boolean;
    className?: string;
}) {
    if (selectable) return widget.icon ? <ArticleIcon article={widget} className={cn('size-4', className)} /> : null;
    return Icon ? <Icon aria-hidden="true" className={cn('size-4 text-muted-foreground', className)} /> : null;
}

export function WidgetTitle({
    widget,
    title,
    icon,
    selectable,
}: {
    widget: Widget;
    title: string;
    icon?: LucideIcon;
    selectable?: boolean;
}) {
    return (
        <h2 className="flex min-w-0 items-center gap-2 text-base font-medium">
            {(selectable ? Boolean(widget.icon) : Boolean(icon)) && (
                <span className="shrink-0">
                    <WidgetIcon widget={widget} icon={icon} selectable={selectable} />
                </span>
            )}
            <span className="truncate">{title}</span>
        </h2>
    );
}

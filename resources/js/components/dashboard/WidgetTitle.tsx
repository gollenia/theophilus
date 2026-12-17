import { cn } from 'cn';
import type { LucideIcon } from 'lucide-react';
import ArticleIcon from '@/components/tree/ArticleIcon';
import type { Widget } from './dashboardTypes';

export function WidgetIcon({
    widget,
    icon: Icon,
    className,
}: {
    widget: Widget;
    icon?: LucideIcon;
    className?: string;
}) {
    if (widget.icon) return <ArticleIcon article={widget} className={cn('size-4', className)} />;
    return Icon ? <Icon aria-hidden="true" className={cn('size-4 text-muted-foreground', className)} /> : null;
}

export function WidgetTitle({ widget, title, icon }: { widget: Widget; title: string; icon?: LucideIcon }) {
    return (
        <h2
            className={`flex min-w-0 items-center gap-2 ${widget.show_border === false ? 'text-xl font-bold' : 'text-base font-medium'}`}
        >
            {widget.show_border !== false && (widget.icon || icon) && (
                <span className="shrink-0">
                    <WidgetIcon widget={widget} icon={icon} />
                </span>
            )}
            <span className="truncate">{title}</span>
        </h2>
    );
}

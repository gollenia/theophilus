import { X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import type { Widget } from './dashboardTypes';
import { resolveWidgetTitle } from './widgetTitleUtils';
import { workspaceWidgetHeaders } from './workspaceWidgetHeaders';

export function DashboardDecorationWidget({
    widget,
    editing,
    onRemove,
}: {
    widget: Widget;
    editing: boolean;
    onRemove: () => void;
}) {
    return (
        <div className="relative flex h-full w-full flex-col">
            {widget.type !== 'heading' && widget.show_title === true && (
                <h2 className="min-w-0 truncate text-xl font-bold">
                    {resolveWidgetTitle(widget.title, workspaceWidgetHeaders[widget.type].defaultTitle)}
                </h2>
            )}
            <div className="flex min-h-0 w-full flex-1 items-center gap-2">
                {widget.type === 'divider' ? (
                    <Separator className="min-w-0 flex-1 !shrink bg-neutral-300 dark:bg-border" />
                ) : widget.type === 'spacer' ? (
                    <div
                        className={`h-full min-w-0 flex-1 ${editing ? 'flex items-center justify-center rounded-md border border-dashed text-xs text-muted-foreground' : ''}`}
                    >
                        {editing && 'Abstandshalter'}
                    </div>
                ) : (
                    <h2 className="min-w-0 truncate text-xl font-semibold">
                        {resolveWidgetTitle(widget.title, 'Überschrift')}
                    </h2>
                )}
                {editing && (
                    <Button
                        type="button"
                        variant="ghost"
                        size="icon-xs"
                        className="widget-remove relative z-20 mr-4"
                        aria-label={`${widget.type === 'divider' ? 'Trennlinie' : widget.type === 'spacer' ? 'Abstandshalter' : 'Überschrift'} entfernen`}
                        onClick={onRemove}
                    >
                        <X />
                    </Button>
                )}
            </div>
        </div>
    );
}

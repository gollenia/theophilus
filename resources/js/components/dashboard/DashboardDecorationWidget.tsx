import { X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { Widget } from './dashboardTypes';
import { DividerWidget } from './widgets/divider/DividerWidget';
import { HeadingWidget } from './widgets/heading/HeadingWidget';
import { SpacerWidget } from './widgets/spacer/SpacerWidget';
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
                    <DividerWidget />
                ) : widget.type === 'spacer' ? (
                    <SpacerWidget editing={editing} />
                ) : (
                    <HeadingWidget title={widget.title} />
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

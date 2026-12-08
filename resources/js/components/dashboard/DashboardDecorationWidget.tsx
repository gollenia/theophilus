import { GripVertical, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Separator } from '@/components/ui/separator';
import type { Widget } from './dashboardTypes';

export function DashboardDecorationWidget({
    widget,
    editing,
    change,
    onRemove,
}: {
    widget: Widget;
    editing: boolean;
    change: (id: string, updates: Partial<Widget>) => void;
    onRemove: () => void;
}) {
    return (
        <div className="relative flex h-full w-full items-center gap-2">
            {editing && (
                <span
                    className="widget-handle flex h-4 w-3 shrink-0 cursor-grab items-center justify-center rounded-xs border border-border bg-border text-muted-foreground"
                    aria-hidden="true"
                >
                    <GripVertical className="size-2.5" />
                </span>
            )}
            {widget.type === 'divider' ? (
                <Separator className="min-w-0 flex-1 !shrink bg-neutral-300 dark:bg-border" />
            ) : widget.type === 'spacer' ? (
                <div
                    className={`h-full min-w-0 flex-1 ${editing ? 'flex items-center justify-center rounded-md border border-dashed text-xs text-muted-foreground' : ''}`}
                >
                    {editing && 'Abstandshalter'}
                </div>
            ) : editing ? (
                <Input
                    aria-label="Überschrift"
                    value={widget.title ?? ''}
                    maxLength={255}
                    placeholder="Überschrift"
                    className="min-w-0 flex-1"
                    onChange={(event) => change(widget.id, { title: event.target.value })}
                />
            ) : (
                <h2 className="min-w-0 truncate text-xl font-semibold">{widget.title?.trim() || 'Überschrift'}</h2>
            )}
            {editing && (
                <Button
                    type="button"
                    variant="ghost"
                    size="icon-xs"
                    className="mr-4"
                    aria-label={`${widget.type === 'divider' ? 'Trennlinie' : widget.type === 'spacer' ? 'Abstandshalter' : 'Überschrift'} entfernen`}
                    onClick={onRemove}
                >
                    <X />
                </Button>
            )}
        </div>
    );
}

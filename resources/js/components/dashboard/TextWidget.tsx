import { Textarea } from '@/components/ui/textarea';
import { WidgetSelect } from './DashboardWidgetSelect';
import type { Widget } from './dashboardTypes';
import { textWidgetColors } from './textWidgetColors';
export function TextWidget({
    widget,
    editing,
    change,
}: {
    widget: Widget;
    editing: boolean;
    change: (id: string, updates: Partial<Widget>) => void;
}) {
    return (
        <>
            {editing && widget.type === 'text' && (
                <div className="mb-2 space-y-1 text-xs">
                    <span>Farbe</span>
                    <WidgetSelect
                        label="Widgetfarbe"
                        value={widget.color ?? 'default'}
                        options={Object.entries(textWidgetColors).map(([value, color]) => ({
                            value,
                            label: color.label,
                        }))}
                        onChange={(value) =>
                            change(widget.id, {
                                color: value as NonNullable<Widget['color']>,
                            })
                        }
                    />
                </div>
            )}
            {editing ? (
                <Textarea
                    aria-label="Widgettext"
                    value={widget.text ?? ''}
                    maxLength={5000}
                    onChange={(event) => change(widget.id, { text: event.target.value })}
                />
            ) : (
                <p className="whitespace-pre-wrap">{widget.text}</p>
            )}
        </>
    );
}

export const textWidgetHeader = { defaultTitle: 'Text', selectableIcon: true };

import { Paintbrush, X } from 'lucide-react';
import type { TElement } from 'platejs';

import { calloutColors, resolveCalloutColor } from '@/components/editor/callout-colors';
import type { SelectedTable } from '@/components/editor/table-inspector';
import { Button } from '@/components/ui/button';
import { FieldLegend, FieldSet } from '@/components/ui/field';
import { InspectorSection } from '@/components/ui/inspector-section';

export function CalloutInspector({
    callout,
    canEdit,
    onChange,
}: {
    callout: SelectedTable;
    canEdit: boolean;
    onChange: (callout: SelectedTable | null) => void;
}) {
    const { editor, element } = callout;
    const selectedColor = resolveCalloutColor(element.backgroundColor);
    function setColor(color: string | null) {
        const path =
            editor.api.findPath(element) ??
            (typeof element.id === 'string'
                ? editor.api.node<TElement>({ at: [], match: { id: element.id } })?.[1]
                : undefined);
        if (!path) return;
        if (color) editor.tf.setNodes({ backgroundColor: color }, { at: path });
        else editor.tf.unsetNodes('backgroundColor', { at: path });
        const updated = editor.api.node<TElement>(path);
        if (updated) onChange({ editor, element: updated[0] });
    }
    return (
        <div className="space-y-4">
            <h3 className="text-sm font-semibold">Callout</h3>
            <InspectorSection title="Design" icon={<Paintbrush />}>
                <FieldSet className="gap-2">
                    <FieldLegend variant="label" className="mb-2">
                        Hintergrund
                    </FieldLegend>
                    {/* biome-ignore lint/a11y/useSemanticElements: This is a labeled group of action buttons, not a form fieldset. */}
                    <div className="flex flex-wrap gap-1" role="group" aria-label="Hintergrundfarbe">
                        <Button
                            type="button"
                            size="icon-sm"
                            variant="ghost"
                            aria-label="Standardfarbe"
                            title="Standardfarbe"
                            aria-pressed={!element.backgroundColor}
                            disabled={!canEdit}
                            onClick={() => setColor(null)}
                            className={!element.backgroundColor ? 'ring-2 ring-ring' : ''}
                        >
                            <span
                                aria-hidden="true"
                                className="flex size-5 items-center justify-center rounded-full border border-foreground/20"
                            >
                                <X className="size-3" />
                            </span>
                        </Button>
                        {calloutColors.map(({ key, label, className }) => (
                            <Button
                                key={key}
                                type="button"
                                size="icon-sm"
                                variant="ghost"
                                aria-label={label}
                                title={label}
                                aria-pressed={selectedColor?.key === key}
                                disabled={!canEdit}
                                onClick={() => setColor(key)}
                                className={selectedColor?.key === key ? 'ring-2 ring-ring' : ''}
                            >
                                <span
                                    aria-hidden="true"
                                    className={`size-5 rounded-full border border-foreground/20 ${className}`}
                                />
                            </Button>
                        ))}
                    </div>
                </FieldSet>
            </InspectorSection>
        </div>
    );
}

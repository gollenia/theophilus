import type { TElement } from 'platejs';

import { calloutColors, resolveCalloutColor } from '@/components/editor/callout-colors';
import type { SelectedTable } from '@/components/editor/table-inspector';
import { Button } from '@/components/ui/button';
import { FieldLegend, FieldSet } from '@/components/ui/field';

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
        <section className="space-y-4">
            <h3 className="text-sm font-semibold">Callout</h3>
            <FieldSet className="gap-2">
                <FieldLegend variant="label" className="mb-0">
                    Hintergrund
                </FieldLegend>
                {/* biome-ignore lint/a11y/useSemanticElements: This is a labeled group of action buttons, not a form fieldset. */}
                <div className="flex flex-wrap gap-1" role="group" aria-label="Hintergrundfarbe">
                    <Button
                        type="button"
                        size="sm"
                        variant={!element.backgroundColor ? 'secondary' : 'ghost'}
                        aria-pressed={!element.backgroundColor}
                        disabled={!canEdit}
                        onClick={() => setColor(null)}
                    >
                        Standard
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
        </section>
    );
}

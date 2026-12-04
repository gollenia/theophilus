import type { TElement } from 'platejs';

import type { SelectedTable } from '@/components/editor/table-inspector';
import { Button } from '@/components/ui/button';
import { FieldLegend, FieldSet } from '@/components/ui/field';

const colors = [
    { label: 'Rot', value: 'color-mix(in srgb, #ef4444 14%, var(--background))' },
    { label: 'Orange', value: 'color-mix(in srgb, #f97316 14%, var(--background))' },
    { label: 'Gelb', value: 'color-mix(in srgb, #eab308 18%, var(--background))' },
    { label: 'Grün', value: 'color-mix(in srgb, #22c55e 14%, var(--background))' },
    { label: 'Blau', value: 'color-mix(in srgb, #3b82f6 14%, var(--background))' },
    { label: 'Violett', value: 'color-mix(in srgb, #a855f7 14%, var(--background))' },
    { label: 'Pink', value: 'color-mix(in srgb, #ec4899 14%, var(--background))' },
];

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
                    {colors.map(({ label, value }) => (
                        <Button
                            key={label}
                            type="button"
                            size="icon-sm"
                            variant="ghost"
                            aria-label={label}
                            title={label}
                            aria-pressed={element.backgroundColor === value}
                            disabled={!canEdit}
                            onClick={() => setColor(value)}
                            className={element.backgroundColor === value ? 'ring-2 ring-ring' : ''}
                        >
                            <span
                                aria-hidden="true"
                                className="size-5 rounded-full border border-foreground/20"
                                style={{ backgroundColor: value }}
                            />
                        </Button>
                    ))}
                </div>
            </FieldSet>
        </section>
    );
}

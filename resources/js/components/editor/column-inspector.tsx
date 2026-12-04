import { setColumns } from '@platejs/layout';
import type { TElement } from 'platejs';

import type { SelectedTable } from '@/components/editor/table-inspector';
import { Button } from '@/components/ui/button';
import { FieldLegend, FieldSet } from '@/components/ui/field';

export function ColumnInspector({
    columns,
    canEdit,
    onChange,
}: {
    columns: SelectedTable;
    canEdit: boolean;
    onChange: (columns: SelectedTable | null) => void;
}) {
    const { editor, element } = columns;
    function changeCount(count: number) {
        const path =
            editor.api.findPath(element) ??
            (typeof element.id === 'string'
                ? editor.api.node<TElement>({ at: [], match: { id: element.id } })?.[1]
                : undefined);
        if (!path) return;
        setColumns(editor, { at: path, columns: count });
        const updated = editor.api.node<TElement>(path);
        if (updated) onChange({ editor, element: updated[0] });
    }
    return (
        <section className="space-y-4">
            <h3 className="text-sm font-semibold">Spalten</h3>
            <FieldSet className="gap-2">
                <FieldLegend variant="label" className="mb-0">
                    Anzahl
                </FieldLegend>
                <div className="inline-flex w-fit gap-1 rounded-md border p-1">
                    {[2, 3].map((count) => (
                        <Button
                            key={count}
                            type="button"
                            size="sm"
                            variant={element.children.length === count ? 'secondary' : 'ghost'}
                            aria-pressed={element.children.length === count}
                            disabled={!canEdit}
                            onClick={() => changeCount(count)}
                        >
                            {count} Spalten
                        </Button>
                    ))}
                </div>
            </FieldSet>
            <p className="text-xs text-muted-foreground">
                Die Breite lässt sich an den Trennlinien zwischen den Spalten ändern.
            </p>
        </section>
    );
}

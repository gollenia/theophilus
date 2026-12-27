import { setColumns } from '@platejs/layout';
import { Columns2 as SectionIcon } from 'lucide-react';
import type { TElement } from 'platejs';
import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import type { SelectedTable } from '@/components/editor/table-inspector';
import { Button } from '@/components/ui/button';
import { FieldLegend, FieldSet } from '@/components/ui/field';
import { InspectorSection } from '@/components/ui/inspector-section';
import { Switch } from '@/components/ui/switch';

export function ColumnInspector({
    columns,
    canEdit,
    onChange,
}: {
    columns: SelectedTable;
    canEdit: boolean;
    onChange: (columns: SelectedTable | null) => void;
}) {
    const { t: tEditor } = useTranslation('editor');

    const { editor, element } = columns;
    const dividerId = useId();
    function update(change: { count: number } | { showColumnDividers: boolean }) {
        if (!canEdit || editor.api.isReadOnly()) return;
        const path =
            editor.api.findPath(element) ??
            (typeof element.id === 'string'
                ? editor.api.node<TElement>({ at: [], match: { id: element.id } })?.[1]
                : undefined);
        if (!path) return;
        if ('count' in change) setColumns(editor, { at: path, columns: change.count });
        else editor.tf.setNodes(change, { at: path });
        const updated = editor.api.node<TElement>(path);
        if (updated) onChange({ editor, element: updated[0] });
    }
    return (
        <InspectorSection title={tEditor('columns')} icon={<SectionIcon />}>
            <div className="grid min-w-0 gap-3">
                <FieldSet className="gap-2">
                    <FieldLegend variant="label" className="mb-0">
                        {tEditor('count')}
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
                                onClick={() => update({ count })}
                            >
                                {count} {tEditor('columns')}
                            </Button>
                        ))}
                    </div>
                </FieldSet>
                <p className="text-xs text-muted-foreground">{tEditor('resizeColumnsHint')}</p>
                <div className="flex items-center justify-between gap-2">
                    <label htmlFor={dividerId} className="text-sm">
                        {tEditor('showColumnDividers')}
                    </label>
                    <Switch
                        id={dividerId}
                        checked={element.showColumnDividers === true}
                        disabled={!canEdit}
                        onCheckedChange={(showColumnDividers) => update({ showColumnDividers })}
                    />
                </div>
            </div>
        </InspectorSection>
    );
}

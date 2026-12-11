import { FileUp, Table2 } from 'lucide-react';
import type { TElement } from 'platejs';
import type { PlateEditor } from 'platejs/react';
import { useId } from 'react';

import { CsvTableImport } from '@/components/editor/CsvTableImport';
import { tableHighlightsHeader } from '@/components/editor/table-style';
import { Checkbox } from '@/components/ui/checkbox';
import { Field, FieldLabel } from '@/components/ui/field';
import { InspectorSection } from '@/components/ui/inspector-section';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

export type SelectedTable = { editor: PlateEditor; element: TElement };

export function TableInspector({
    table,
    canEdit,
    onChange,
}: {
    table: SelectedTable;
    canEdit: boolean;
    onChange: (table: SelectedTable | null) => void;
}) {
    const borderId = useId();
    const { editor, element } = table;
    const borders = element.tableBorders === 'outer' || element.tableBorders === 'none' ? element.tableBorders : 'all';

    function update(properties: {
        tableBorders?: 'all' | 'outer' | 'none';
        stripedRows?: boolean;
        highlightHeader?: boolean;
    }) {
        const path = editor.api.findPath(element);
        const entry = path
            ? editor.api.node<TElement>(path)
            : typeof element.id === 'string'
              ? editor.api.node<TElement>({ at: [], match: { id: element.id } })
              : undefined;
        if (entry?.[0].type !== 'table') return;
        editor.tf.setNodes(properties, { at: entry[1] });
        const updated = editor.api.node<TElement>(entry[1]);
        if (updated) onChange({ editor, element: updated[0] });
    }

    return (
        <div className="[&>section+section]:-mt-px">
            <InspectorSection title="Tabelle" icon={<Table2 />}>
                <div className="space-y-4 pt-3">
                    <Field className="gap-2">
                        <FieldLabel htmlFor={borderId}>Rahmen</FieldLabel>
                        <Select
                            items={{ all: 'Alle Rahmen', outer: 'Nur außen', none: 'Keine' }}
                            value={borders}
                            disabled={!canEdit}
                            onValueChange={(value) => {
                                if (value === 'all' || value === 'outer' || value === 'none')
                                    update({ tableBorders: value });
                            }}
                        >
                            <SelectTrigger id={borderId} className="w-full">
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">Alle Rahmen</SelectItem>
                                <SelectItem value="outer">Nur außen</SelectItem>
                                <SelectItem value="none">Keine</SelectItem>
                            </SelectContent>
                        </Select>
                    </Field>
                    <Label className="cursor-pointer">
                        <Checkbox
                            checked={element.stripedRows === true}
                            disabled={!canEdit}
                            onCheckedChange={(checked) => update({ stripedRows: checked === true })}
                        />{' '}
                        Abwechselnde Zeilenfarben
                    </Label>
                    <Label className="cursor-pointer">
                        <Checkbox
                            checked={tableHighlightsHeader(element)}
                            disabled={!canEdit}
                            onCheckedChange={(checked) => update({ highlightHeader: checked === true })}
                        />{' '}
                        Erste Zeile hervorheben
                    </Label>
                </div>
            </InspectorSection>
            <InspectorSection title="CSV importieren" icon={<FileUp />}>
                <CsvTableImport
                    key={typeof element.id === 'string' ? element.id : undefined}
                    table={table}
                    canEdit={canEdit}
                    onChange={onChange}
                />
            </InspectorSection>
        </div>
    );
}

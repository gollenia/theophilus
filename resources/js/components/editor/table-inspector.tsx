import { FileUp, Table2 } from 'lucide-react';
import type { TElement } from 'platejs';
import type { PlateEditor } from 'platejs/react';
import { useId } from 'react';
import { useTranslation } from 'react-i18next';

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
    const { t: tEditor } = useTranslation('editor');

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
        <div className="grid min-w-0 gap-3">
            <InspectorSection title={tEditor('table')} icon={<Table2 />}>
                <div className="space-y-4 pt-3">
                    <Field className="gap-2">
                        <FieldLabel htmlFor={borderId}>{tEditor('border')}</FieldLabel>
                        <Select
                            items={{
                                all: tEditor('allBorders'),
                                outer: tEditor('outerBordersOnly'),
                                none: tEditor('keine'),
                            }}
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
                                <SelectItem value="all">{tEditor('allBorders')}</SelectItem>
                                <SelectItem value="outer">{tEditor('outerBordersOnly')}</SelectItem>
                                <SelectItem value="none">{tEditor('keine')}</SelectItem>
                            </SelectContent>
                        </Select>
                    </Field>
                    <Label className="cursor-pointer">
                        <Checkbox
                            checked={element.stripedRows === true}
                            disabled={!canEdit}
                            onCheckedChange={(checked) => update({ stripedRows: checked === true })}
                        />{' '}
                        {tEditor('alternatingRowColors')}
                    </Label>
                    <Label className="cursor-pointer">
                        <Checkbox
                            checked={tableHighlightsHeader(element)}
                            disabled={!canEdit}
                            onCheckedChange={(checked) => update({ highlightHeader: checked === true })}
                        />{' '}
                        {tEditor('highlightFirstRow')}
                    </Label>
                </div>
            </InspectorSection>
            <InspectorSection title={tEditor('importCsv')} icon={<FileUp />}>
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

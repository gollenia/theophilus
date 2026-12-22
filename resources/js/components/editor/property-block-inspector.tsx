import { ListFilter as SectionIcon } from 'lucide-react';
import type { TElement } from 'platejs';
import { useContext, useId } from 'react';
import { useTranslation } from 'react-i18next';
import { PropertyBlockDataContext } from '@/components/editor/property-block';
import type { SelectedTable } from '@/components/editor/table-inspector';
import { Field, FieldLabel } from '@/components/ui/field';
import { InspectorSection } from '@/components/ui/inspector-section';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

export function PropertyBlockInspector({
    block,
    canEdit,
    onChange,
}: {
    block: SelectedTable;
    canEdit: boolean;
    onChange: (block: SelectedTable | null) => void;
}) {
    const { t: tEditor } = useTranslation('editor');

    const data = useContext(PropertyBlockDataContext);
    const propertyId = useId();
    const displayId = useId();
    const { editor, element } = block;
    function update(properties: Record<string, unknown>) {
        const path =
            editor.api.findPath(element) ??
            (typeof element.id === 'string'
                ? editor.api.node<TElement>({ at: [], match: { id: element.id } })?.[1]
                : undefined);
        if (!path) return;
        editor.tf.setNodes(properties, { at: path });
        const updated = editor.api.node<TElement>(path);
        if (updated) onChange({ editor, element: updated[0] });
    }
    const selected = data?.properties.find((property) => property.id === element.propertyId);
    const display = element.display === 'label' || element.display === 'card' ? element.display : 'value';
    return (
        <InspectorSection title={tEditor('property')} icon={<SectionIcon />}>
            <div className="grid min-w-0 gap-3">
                {!data ? (
                    <p className="text-sm text-muted-foreground">{tEditor('propertiesAreOnlyAvailableInCollection')}</p>
                ) : (
                    <Field className="gap-2">
                        <FieldLabel htmlFor={propertyId}>{tEditor('property')}</FieldLabel>
                        <Select
                            value={selected ? String(selected.id) : null}
                            disabled={!canEdit || data.properties.length === 0}
                            items={Object.fromEntries(
                                data.properties.map((property) => [String(property.id), property.name]),
                            )}
                            onValueChange={(value) => {
                                if (value) update({ propertyId: Number(value) });
                            }}
                        >
                            <SelectTrigger id={propertyId} className="w-full">
                                <SelectValue placeholder={tEditor('selectProperty')} />
                            </SelectTrigger>
                            <SelectContent>
                                {data.properties.map((property) => (
                                    <SelectItem key={property.id} value={String(property.id)}>
                                        {property.name}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                        {element.propertyId && !selected ? (
                            <p className="text-sm text-muted-foreground">{tEditor('propertyUnavailable')}</p>
                        ) : null}
                    </Field>
                )}
                <Field className="gap-2">
                    <FieldLabel htmlFor={displayId}>{tEditor('display')}</FieldLabel>
                    <Select
                        value={display}
                        disabled={!canEdit}
                        items={{ value: tEditor('valueOnly'), label: tEditor('withLabel'), card: tEditor('card') }}
                        onValueChange={(value) => {
                            if (value) update({ display: value });
                        }}
                    >
                        <SelectTrigger id={displayId} className="w-full">
                            <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="value">{tEditor('valueOnly')}</SelectItem>
                            <SelectItem value="label">{tEditor('withLabel')}</SelectItem>
                            <SelectItem value="card">{tEditor('card')}</SelectItem>
                        </SelectContent>
                    </Select>
                </Field>
            </div>
        </InspectorSection>
    );
}

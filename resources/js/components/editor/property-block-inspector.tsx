import { ChevronDown, ChevronUp, ListFilter as SectionIcon } from 'lucide-react';
import type { TElement } from 'platejs';
import { useContext, useId } from 'react';
import { useTranslation } from 'react-i18next';
import { PropertyBlockDataContext } from '@/components/editor/property-block';
import type { SelectedTable } from '@/components/editor/table-inspector';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Field, FieldLabel } from '@/components/ui/field';
import { InspectorSection } from '@/components/ui/inspector-section';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { move } from '@/components/views/table/repeater';
import { blockFields, propertyMode, propertyModes } from './property-display';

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
    const { t } = useTranslation('collections');
    const display = propertyMode(selected?.type, element.display, selected?.configuration?.multiple);
    const modes = propertyModes(selected?.type, selected?.configuration?.multiple);
    const labels: Record<string, string> = {
        value: tEditor('valueOnly'),
        label: tEditor('withLabel'),
        card: tEditor('card'),
        table: t('table'),
        list: t('list'),
        icon: tEditor('propertyWithIcon'),
        details: tEditor('propertyDetails'),
    };
    const { all, visible } = blockFields(selected?.configuration?.fields, element.fieldOrder, element.hiddenFields);
    const isRows = selected?.type === 'repeater' && (display === 'list' || display === 'table');
    function toggle(key: 'showHeading' | 'showHeader' | 'showIcons' | 'allowAddRows' | 'allowEditRows', label: string) {
        return (
            <Label className="flex items-center justify-between gap-2">
                {label}
                <Switch
                    size="sm"
                    disabled={!canEdit}
                    checked={
                        key === 'showHeading' || key === 'allowAddRows' || key === 'allowEditRows'
                            ? element[key] === true
                            : element[key] !== false
                    }
                    onCheckedChange={(checked) => update({ [key]: checked })}
                />
            </Label>
        );
    }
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
                                if (value && Number(value) !== selected?.id)
                                    update({
                                        propertyId: Number(value),
                                        display: propertyMode(
                                            data.properties.find((p) => p.id === Number(value))?.type,
                                            display,
                                            data.properties.find((p) => p.id === Number(value))?.configuration
                                                ?.multiple,
                                        ),
                                        fieldOrder: [],
                                        hiddenFields: [],
                                        allowAddRows: false,
                                        allowEditRows: false,
                                    });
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
                        items={labels}
                        onValueChange={(value) => {
                            if (value) update({ display: value });
                        }}
                    >
                        <SelectTrigger id={displayId} className="w-full">
                            <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                            {modes.map((mode) => (
                                <SelectItem key={mode} value={mode}>
                                    {labels[mode]}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                </Field>
                {['list', 'table', 'icon', 'details'].includes(display) &&
                    toggle('showHeading', tEditor('propertyHeading'))}
                {display === 'table' && toggle('showHeader', tEditor('propertyHeader'))}
                {isRows && toggle('allowAddRows', tEditor('propertyAllowAddRows'))}
                {isRows && toggle('allowEditRows', tEditor('propertyAllowEditRows'))}
                {isRows && all.some((f) => f.type === 'catalog') && toggle('showIcons', tEditor('propertyIcons'))}
                {isRows && (
                    <fieldset className="min-w-0 space-y-1">
                        <legend className="mb-1 text-sm font-medium">{tEditor('propertyFields')}</legend>
                        {all.map((field, index) => {
                            const checked = visible.includes(field);
                            return (
                                <div key={field.key} className="flex min-w-0 items-center gap-1">
                                    <Label className="min-w-0 flex-1 gap-2">
                                        <Checkbox
                                            checked={checked}
                                            disabled={!canEdit || (checked && visible.length === 1)}
                                            onCheckedChange={(next) =>
                                                update({
                                                    hiddenFields: all
                                                        .filter((f) => (f === field ? !next : !visible.includes(f)))
                                                        .map((f) => f.key),
                                                })
                                            }
                                        />
                                        <span className="truncate">{field.label}</span>
                                    </Label>
                                    {[-1, 1].map((offset) => {
                                        const title =
                                            offset < 0
                                                ? t('moveUp', { name: field.label })
                                                : t('moveDown', { name: field.label });
                                        return (
                                            <Button
                                                key={offset}
                                                type="button"
                                                size="icon-sm"
                                                variant="ghost"
                                                title={title}
                                                aria-label={title}
                                                disabled={!canEdit || !all[index + offset]}
                                                onClick={() =>
                                                    update({ fieldOrder: move(all, index, offset).map((f) => f.key) })
                                                }
                                            >
                                                {offset < 0 ? <ChevronUp /> : <ChevronDown />}
                                            </Button>
                                        );
                                    })}
                                </div>
                            );
                        })}
                    </fieldset>
                )}
            </div>
        </InspectorSection>
    );
}

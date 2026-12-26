import { router } from '@inertiajs/react';
import { ListTree } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { CatalogPicker, CatalogSelection } from '@/components/catalogs/CatalogPicker';
import { bindCatalogs, type Catalogs } from '@/components/catalogs/catalog';
import { AssignedTags } from '@/components/tags/TagSelector';
import { Button } from '@/components/ui/button';
import { InspectorSection } from '@/components/ui/inspector-section';
import { usePropertyFormatters } from '@/components/views/table/usePropertyFormatters';
import { BibleReferenceEditor, parseBibleReference } from './cells/BibleReferenceEditor';
import { BooleanCell } from './cells/BooleanCell';
import { DateEditor } from './cells/DateCell';
import { DurationEditor } from './cells/DurationCell';
import { HistoricalDateEditor } from './cells/HistoricalDateEditor';
import { LocationEditor } from './cells/LocationEditor';
import { MultiSelectEditor } from './cells/MultiSelectEditor';
import { NumberEditor } from './cells/NumberCell';
import { RatingCell } from './cells/RatingCell';
import { RelationEditor } from './cells/RelationEditor';
import { RepeaterEditor } from './cells/RepeaterEditor';
import { SelectEditor } from './cells/SelectCell';
import { TextEditor } from './cells/TextCell';
import { computedPropertyTypes } from './computedProperty';
import { PropertyOptionBadge } from './PropertyOptionBadge';
import { formatDuration, safeWebUrl } from './propertyFormatting';
import {
    createPropertyOption,
    savePropertyLocation,
    savePropertyRelations,
    savePropertyValue,
} from './propertyValueApi';
import { RepeaterPreviewValue } from './RepeaterPreviewValue';
import type { CollectionEntry, CollectionProperty, LocationValue } from './types';

interface Props {
    workspace: { slug: string };
    data: {
        collection: { id: number; name: string };
        entry: CollectionEntry;
        properties: CollectionProperty[];
        catalogs?: Catalogs;
        canEdit: boolean;
    };
}

export function PropertyInspector({ workspace, data }: Props) {
    const formats = usePropertyFormatters();
    const { t: tView } = useTranslation('collections');

    const [editing, setEditing] = useState<number | null>(null);
    const [error, setError] = useState('');
    const [pending, setPending] = useState(false);
    const [properties, setProperties] = useState(() => bindCatalogs(data.properties, data.catalogs));
    useEffect(() => setProperties(bindCatalogs(data.properties, data.catalogs)), [data.properties, data.catalogs]);
    const context = { workspace, collection: data.collection };
    async function save(action: () => Promise<unknown>) {
        if (pending) return;
        setPending(true);
        setError('');
        try {
            await action();
            setEditing(null);
            router.reload({ only: ['propertyInspector'] });
        } catch {
            setError(tView('changeFailed'));
        } finally {
            setPending(false);
        }
    }
    function valueSave(
        property: CollectionProperty,
        value: string | number | boolean | null,
        optionId?: number | null,
        optionIds?: number[],
    ) {
        void save(() => savePropertyValue(context, data.entry, property, value, optionId, optionIds));
    }
    return (
        <InspectorSection title={`Properties · ${data.collection.name}`} icon={<ListTree />}>
            <div className="grid min-w-0 gap-3">
                {error && (
                    <p role="alert" className="text-sm text-destructive">
                        {error}
                    </p>
                )}
                {properties.length === 0 && <p className="text-sm text-muted-foreground">{tView('noProperties')}</p>}
                {properties.map((property) => {
                    const value = data.entry.property_values.find((item) => item.property_id === property.id);
                    const relations = data.entry.outgoing_relations.filter((item) => item.property_id === property.id);
                    const formula = data.entry.formula_results?.[property.id];
                    const preview = property.type === 'repeater' ? formats.repeater(property, value?.value_text) : null;
                    let display: string = '';
                    if (computedPropertyTypes.includes(property.type))
                        display = formats.formatComputedProperty(data.entry, property.type);
                    else if (property.type === 'formula')
                        display = formula?.error
                            ? ''
                            : formats.formatFormulaValue(formula?.value, property.configuration?.unit);
                    else if (preview) display = preview.value;
                    else if (property.type === 'number')
                        display = formats.formatNumber(
                            value?.value_number,
                            property.configuration?.decimal_places ?? 0,
                            property.configuration?.unit,
                        );
                    else if (property.type === 'historical_date')
                        display = formats.formatHistoricalDate(value?.value_text);
                    else if (property.type === 'person') display = value?.person?.name ?? '';
                    else if (property.type === 'duration') display = formatDuration(value?.value_number);
                    else if (property.type === 'date') display = formats.formatDate(value?.value_date);
                    else if (property.type === 'boolean')
                        display = value?.value_boolean == null ? '' : value.value_boolean ? tView('yes') : tView('no');
                    else if (
                        property.type === 'select' ||
                        property.type === 'multi_select' ||
                        property.type === 'status'
                    )
                        display = value?.options.map((option) => option.label).join(', ') ?? '';
                    else if (property.type === 'relation')
                        display = relations
                            .map((relation) => relation.target_article?.title)
                            .filter(Boolean)
                            .join(', ');
                    else if (property.type === 'bible_reference')
                        display = parseBibleReference(value?.value_text)?.label ?? '';
                    else display = value?.value_text ?? '';
                    const displayContent =
                        property.type === 'catalog' && value?.value_text ? (
                            <CatalogSelection
                                catalog={property.catalog}
                                value={value?.value_text}
                                multiple={property.configuration?.multiple}
                            />
                        ) : preview?.value ? (
                            <RepeaterPreviewValue preview={preview} />
                        ) : (property.type === 'select' ||
                              property.type === 'multi_select' ||
                              property.type === 'status') &&
                          value?.options.length ? (
                            <span className="flex flex-wrap gap-1">
                                {value.options.map((option) => (
                                    <PropertyOptionBadge key={option.id} option={option} />
                                ))}
                            </span>
                        ) : (
                            display
                        );
                    const close = () => setEditing(null);
                    let editor = null;
                    if (editing === property.id) {
                        if (property.type === 'repeater')
                            editor = (
                                <RepeaterEditor
                                    properties={properties}
                                    entry={data.entry}
                                    property={property}
                                    onClose={close}
                                    onSave={async (entry, schema, rows) => {
                                        const saved = await savePropertyValue(context, entry, schema, rows);
                                        router.reload({ only: ['propertyInspector'] });
                                        return saved;
                                    }}
                                />
                            );
                        else if (property.type === 'catalog')
                            editor = (
                                <CatalogPicker
                                    multiple={property.configuration?.multiple}
                                    catalog={property.catalog}
                                    value={value?.value_text}
                                    onClose={close}
                                    onSave={(next) => valueSave(property, next)}
                                />
                            );
                        else if (property.type === 'bible_reference')
                            editor = (
                                <BibleReferenceEditor
                                    value={value?.value_text}
                                    onClose={close}
                                    onSave={(next) => valueSave(property, next)}
                                />
                            );
                        else if (property.type === 'historical_date')
                            editor = (
                                <HistoricalDateEditor
                                    value={value?.value_text}
                                    onClose={close}
                                    onSave={(next) => valueSave(property, next)}
                                />
                            );
                        else if (property.type === 'date')
                            editor = (
                                <DateEditor
                                    value={value?.value_date ?? null}
                                    onSave={(next) => valueSave(property, next)}
                                    onClose={close}
                                />
                            );
                        else if (property.type === 'person')
                            editor = (
                                <SelectEditor
                                    options={(property.people ?? []).map((person, position) => ({
                                        id: person.id,
                                        label: person.name,
                                        position,
                                    }))}
                                    selectedId={value?.value_user_id ?? undefined}
                                    onClose={close}
                                    onSave={(next) => valueSave(property, next)}
                                />
                            );
                        else if (property.type === 'duration')
                            editor = (
                                <DurationEditor
                                    value={value?.value_number ?? null}
                                    onClose={close}
                                    onSave={(next) => valueSave(property, next)}
                                />
                            );
                        else if (property.type === 'number')
                            editor = (
                                <NumberEditor
                                    value={value?.value_number ?? null}
                                    onSave={(next) => valueSave(property, next)}
                                    onClose={close}
                                />
                            );
                        else if (property.type === 'select' || property.type === 'status')
                            editor = (
                                <SelectEditor
                                    options={property.options}
                                    status={property.type === 'status'}
                                    selectedId={value?.options[0]?.id}
                                    onSave={(next) => valueSave(property, null, next)}
                                    onClose={close}
                                />
                            );
                        else if (property.type === 'multi_select')
                            editor = (
                                <MultiSelectEditor
                                    options={property.options}
                                    selectedIds={value?.options.map((option) => option.id) ?? []}
                                    onClose={close}
                                    onSave={(ids) => valueSave(property, null, null, ids)}
                                    onCreate={async (label) => {
                                        const option = await createPropertyOption(context, property, label);
                                        setProperties((items) =>
                                            items.map((item) =>
                                                item.id === property.id
                                                    ? { ...item, options: [...item.options, option] }
                                                    : item,
                                            ),
                                        );
                                        return option;
                                    }}
                                />
                            );
                        else if (property.type === 'relation')
                            editor = (
                                <RelationEditor
                                    multiple={property.configuration?.multiple}
                                    workspace={workspace}
                                    relations={relations}
                                    onClose={close}
                                    onSave={(ids) =>
                                        void save(() => savePropertyRelations(context, data.entry, property, ids))
                                    }
                                />
                            );
                        else if (property.type === 'location')
                            editor = (
                                <LocationEditor
                                    workspace={workspace}
                                    value={value}
                                    onClose={close}
                                    onSave={(location: LocationValue | null) =>
                                        void save(() => savePropertyLocation(context, data.entry, property, location))
                                    }
                                />
                            );
                        else
                            editor = (
                                <TextEditor
                                    value={value?.value_text ?? ''}
                                    onSave={(next) => valueSave(property, next)}
                                    onClose={close}
                                />
                            );
                    }
                    return (
                        <div
                            key={property.id}
                            className="grid gap-1 border-b border-neutral-300 pb-3 dark:border-neutral-700"
                        >
                            <span className="text-sm text-muted-foreground">{property.name}</span>
                            {property.type === 'tags' ? (
                                <AssignedTags articleId={data.entry.id} showEmptyLabel />
                            ) : property.type === 'rating' ? (
                                <RatingCell
                                    value={value?.value_number}
                                    onChange={
                                        data.canEdit && !pending ? (next) => valueSave(property, next) : undefined
                                    }
                                />
                            ) : property.type === 'boolean' && data.canEdit ? (
                                <BooleanCell
                                    value={value?.value_boolean ?? null}
                                    onChange={(next) => valueSave(property, next)}
                                />
                            ) : (
                                (editor ??
                                (data.canEdit &&
                                property.type !== 'formula' &&
                                !computedPropertyTypes.includes(property.type) ? (
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        className="h-auto min-h-8 justify-start whitespace-normal px-2 text-left font-normal"
                                        disabled={pending}
                                        onClick={() => setEditing(property.id)}
                                    >
                                        {displayContent || tView('empty')}
                                    </Button>
                                ) : (
                                    <span className="min-h-8 px-2 py-1 text-sm">
                                        {property.type === 'formula' ? display : displayContent || '—'}
                                    </span>
                                )))
                            )}
                            {property.type === 'url' && safeWebUrl(value?.value_text) && editing !== property.id && (
                                <a
                                    href={safeWebUrl(value?.value_text) ?? undefined}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="w-fit px-2 text-sm underline"
                                >
                                    {tView('openLink')}
                                </a>
                            )}
                        </div>
                    );
                })}
            </div>
        </InspectorSection>
    );
}

import { AssignedTags } from '@/components/tags/TagSelector';
import { usePropertyFormatters } from '@/components/views/table/usePropertyFormatters';
import { catalogNames } from '../catalogs/catalog';
import { parseBibleReference } from './table/cells/BibleReferenceEditor';
import { computedPropertyTypes } from './table/computedProperty';
import { PropertyOptionBadge } from './table/PropertyOptionBadge';
import { formatDuration, safeWebUrl } from './table/propertyFormatting';
import { RepeaterPreviewValue } from './table/RepeaterPreviewValue';
import type { CollectionEntry, CollectionProperty } from './table/types';

export function displayValue(
    entry: CollectionEntry,
    property: CollectionProperty,
    formats: ReturnType<typeof usePropertyFormatters>,
): string {
    if (computedPropertyTypes.includes(property.type)) return formats.formatComputedProperty(entry, property.type);
    const value = entry.property_values.find((item) => item.property_id === property.id);
    if (property.type === 'formula') {
        const result = entry.formula_results?.[property.id];
        if (result?.error || result?.value == null) return '';
        return formats.formatFormulaValue(result.value, property.configuration?.unit);
    }
    if (property.type === 'relation')
        return entry.outgoing_relations
            .filter((relation) => relation.property_id === property.id && relation.target_article)
            .map((relation) => relation.target_article?.title || formats.unnamed)
            .join(', ');
    if (property.type === 'repeater') return formats.repeater(property, value?.value_text).value;
    if (!value) return '';
    if (property.type === 'catalog') return catalogNames(property.catalog, value.value_text).join(', ');
    if (property.type === 'bible_reference') return parseBibleReference(value.value_text)?.label ?? '';
    if (property.type === 'person') return value.person?.name ?? '';
    if (property.type === 'duration') return formatDuration(value.value_number);
    if (property.type === 'rating') {
        const rating = Number(value.value_number);
        return value.value_number == null ? '' : `${'★'.repeat(rating)}${'☆'.repeat(5 - rating)}`;
    }
    if (property.type === 'historical_date') return formats.formatHistoricalDate(value.value_text);
    if (property.type === 'number')
        return formats.formatNumber(
            value.value_number,
            property.configuration?.decimal_places ?? 0,
            property.configuration?.unit,
        );
    if (property.type === 'date') return formats.formatDate(value.value_date);
    if (property.type === 'boolean') return value.value_boolean == null ? '' : formats.boolean(value.value_boolean);
    if (property.type === 'select' || property.type === 'multi_select' || property.type === 'status')
        return value.options.map((option) => option.label).join(', ');
    return value.value_text ?? '';
}

export function EntryPropertyList({
    entry,
    properties,
    className,
    showLabels = true,
    layout,
}: {
    entry: CollectionEntry;
    properties: CollectionProperty[];
    className?: string;
    showLabels?: boolean;
    layout?: 'column' | 'details';
}) {
    const formats = usePropertyFormatters();
    const listClasses =
        layout === 'details'
            ? 'peer grid gap-x-6 gap-y-3 px-3 py-3 text-sm empty:hidden [overflow-wrap:anywhere] @xl:grid-cols-[repeat(auto-fit,minmax(13rem,1fr))] @xl:px-9 [&>div]:min-w-0 [&>div]:block [&_dt]:text-xs [&_dd]:text-left [&_dd>span]:justify-start [&_.truncate]:whitespace-normal [&_[data-slot=badge]]:max-w-full [&_[data-slot=badge]]:h-auto [&_[data-slot=badge]]:whitespace-normal'
            : layout === 'column'
              ? 'overflow-hidden whitespace-nowrap [&_dd]:overflow-hidden [&_dd>.flex]:flex-nowrap [&_[data-slot=badge]]:max-w-full [&_[data-slot=badge]]:truncate'
              : className;
    return (
        <dl className={listClasses ?? 'w-full space-y-1.5'}>
            {properties.map((property) => {
                if (property.type === 'tags')
                    return (
                        <div key={property.id} className="flex min-w-0 flex-wrap gap-1">
                            {showLabels && <dt className="text-muted-foreground">{property.name}</dt>}
                            <dd className="min-w-0">
                                <AssignedTags articleId={entry.id} readOnly />
                            </dd>
                        </div>
                    );
                const preview =
                    property.type === 'repeater'
                        ? formats.repeater(
                              property,
                              entry.property_values.find((v) => v.property_id === property.id)?.value_text,
                          )
                        : null;
                const value = preview?.value ?? displayValue(entry, property, formats);
                const options =
                    property.type === 'select' || property.type === 'multi_select' || property.type === 'status'
                        ? entry.property_values.find((item) => item.property_id === property.id)?.options
                        : undefined;
                return value === '' ? null : (
                    <div
                        key={property.id}
                        className={
                            showLabels
                                ? 'grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-2 text-sm'
                                : layout === 'column'
                                  ? 'min-w-0 text-sm'
                                  : 'min-w-0 text-sm text-muted-foreground'
                        }
                    >
                        <dt className={showLabels ? 'truncate text-muted-foreground' : 'sr-only'}>{property.name}</dt>
                        <dd className={showLabels ? 'min-w-0 text-right' : 'min-w-0'}>
                            {preview ? (
                                <RepeaterPreviewValue preview={preview} />
                            ) : options ? (
                                <span className={`flex flex-wrap gap-1 ${showLabels ? 'justify-end' : ''}`}>
                                    {options.map((option) => (
                                        <PropertyOptionBadge key={option.id} option={option} />
                                    ))}
                                </span>
                            ) : property.type === 'url' && safeWebUrl(value) ? (
                                <a
                                    href={safeWebUrl(value) ?? undefined}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="block truncate underline"
                                    onClick={(event) => event.stopPropagation()}
                                >
                                    {value}
                                </a>
                            ) : (
                                <span className="block truncate">{value}</span>
                            )}
                        </dd>
                    </div>
                );
            })}
        </dl>
    );
}

import type { TElement } from 'platejs';
import { createContext, useContext } from 'react';
import { useTranslation } from 'react-i18next';
import { displayValue } from '@/components/views/EntryPropertyList';
import { PropertyOptionBadge } from '@/components/views/table/PropertyOptionBadge';
import { safeWebUrl } from '@/components/views/table/propertyFormatting';
import type { CollectionEntry, CollectionProperty } from '@/components/views/table/types';
import { usePropertyFormatters } from '@/components/views/table/usePropertyFormatters';

export type PropertyBlockData = { entry: CollectionEntry; properties: CollectionProperty[] } | null;
export const PropertyBlockDataContext = createContext<PropertyBlockData>(null);

export function PropertyBlockContent({ element, editing = false }: { element: TElement; editing?: boolean }) {
    const { t: tEditor } = useTranslation('editor');

    const formats = usePropertyFormatters();
    const data = useContext(PropertyBlockDataContext);
    const property = data?.properties.find((item) => item.id === element.propertyId);
    if (!data || !property) {
        return editing ? (
            <p className="text-sm text-muted-foreground">
                {!data
                    ? tEditor('propertiesAreOnlyAvailableInCollection')
                    : element.propertyId
                      ? tEditor('propertyNotFound')
                      : tEditor('selectAPropertyInTheInspector')}
            </p>
        ) : null;
    }
    const value = displayValue(data.entry, property, formats);
    const options = ['select', 'multi_select', 'status'].includes(property.type)
        ? data.entry.property_values.find((item) => item.property_id === property.id)?.options
        : undefined;
    const mode = element.display === 'label' || element.display === 'card' ? element.display : 'value';
    return (
        <div className={mode === 'card' ? 'rounded-lg border border-neutral-300 p-4 dark:border-border' : ''}>
            {mode !== 'value' && <p className="mb-1 text-sm text-muted-foreground">{property.name}</p>}
            {value ? (
                options?.length ? (
                    <span className="flex flex-wrap gap-1">
                        {options.map((option) => (
                            <PropertyOptionBadge key={option.id} option={option} />
                        ))}
                    </span>
                ) : property.type === 'url' && safeWebUrl(value) ? (
                    <a
                        href={safeWebUrl(value) ?? undefined}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="break-all underline"
                    >
                        {value}
                    </a>
                ) : (
                    <p className={mode === 'card' ? 'text-xl font-medium' : 'whitespace-pre-wrap break-words'}>
                        {value}
                    </p>
                )
            ) : editing ? (
                <p className="text-sm text-muted-foreground">{tEditor('noValue')}</p>
            ) : null}
        </div>
    );
}

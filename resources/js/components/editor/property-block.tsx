import type { TElement } from 'platejs';
import { createContext, useContext } from 'react';
import { useTranslation } from 'react-i18next';
import { CatalogLabel } from '@/components/catalogs/CatalogPicker';
import { bindCatalogs, type Catalogs, catalogDisplayValue, catalogIds } from '@/components/catalogs/catalog';
import { AssignedTags } from '@/components/tags/TagSelector';
import { displayValue } from '@/components/views/EntryPropertyList';
import type { SaveRows } from '@/components/views/table/cells/RepeaterEditor';
import { PropertyOptionBadge } from '@/components/views/table/PropertyOptionBadge';
import { safeWebUrl } from '@/components/views/table/propertyFormatting';
import { fieldUnit, fieldValue, readRows } from '@/components/views/table/repeater';
import type { CollectionEntry, CollectionProperty } from '@/components/views/table/types';
import { usePropertyFormatters } from '@/components/views/table/usePropertyFormatters';
import { show as showArticle } from '@/routes/articles';
import { blockFields, propertyMode, repeaterActions } from './property-display';
import { PropertyRepeaterActions } from './property-repeater-actions';

export type PropertyBlockData = {
    entry: CollectionEntry;
    properties: CollectionProperty[];
    catalogs?: Catalogs;
    workspace?: string;
    saveRows?: SaveRows;
} | null;
export type TemplateProperty = Pick<CollectionProperty, 'id' | 'name' | 'type' | 'configuration'>;
export const PropertyBlockDataContext = createContext<
    PropertyBlockData | { template: true; properties: TemplateProperty[] }
>(null);

export function PropertyBlockContent({ element, editing = false }: { element: TElement; editing?: boolean }) {
    const { t: tEditor } = useTranslation('editor');

    const formats = usePropertyFormatters();
    const data = useContext(PropertyBlockDataContext);
    if (data && 'template' in data) {
        const field = data.properties.find((item) => item.id === element.propertyId);
        return (
            <p className="text-sm text-muted-foreground">
                {field
                    ? tEditor('templateProperty', { name: field.name })
                    : element.propertyId
                      ? tEditor('propertyNotFound')
                      : tEditor('selectAPropertyInTheInspector')}
            </p>
        );
    }
    const selected = data?.properties.find((item) => item.id === element.propertyId);
    if (!data || !selected) {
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
    const property = data.catalogs ? bindCatalogs([selected], data.catalogs)[0] : selected;
    const mode = propertyMode(property.type, element.display, property.configuration?.multiple);
    const stored = data.entry.property_values.find((item) => item.property_id === property.id);
    const empty = editing ? <p className="text-sm text-muted-foreground">{tEditor('noValue')}</p> : null;
    const heading = element.showHeading === true && <p className="mb-2 text-sm font-medium">{property.name}</p>;
    if (property.type === 'tags')
        return (
            <div className={mode === 'card' ? 'rounded-lg border border-neutral-300 p-4 dark:border-border' : ''}>
                {mode === 'label' || mode === 'card' ? (
                    <p className="mb-1 text-sm text-muted-foreground">{property.name}</p>
                ) : mode === 'list' ? (
                    heading
                ) : null}
                <AssignedTags articleId={data.entry.id} readOnly vertical={mode === 'list'} />
            </div>
        );
    if (property.type === 'catalog' && (mode === 'icon' || mode === 'details' || mode === 'list')) {
        const ids = catalogIds(stored?.value_text);
        if (!ids.length) return empty;
        return (
            <div className="min-w-0 [overflow-wrap:anywhere]">
                {heading}
                <ul className="space-y-2">
                    {ids.map((id) => {
                        const item = property.catalog?.items?.[id];
                        if (!item) return <li key={id}>{id}</li>;
                        return (
                            <li key={id}>
                                <CatalogLabel item={item} listRow={mode === 'list'} />
                                {mode === 'details' && (
                                    <dl className="mt-2 divide-y divide-neutral-300 text-sm dark:divide-neutral-700">
                                        {property.catalog?.fields.map((field) => {
                                            const value = formats.formatField(
                                                field,
                                                catalogDisplayValue(
                                                    field,
                                                    item.values[field.key],
                                                    property.catalog?.items,
                                                ),
                                            );
                                            return (
                                                value && (
                                                    <div key={field.key} className="grid grid-cols-2 gap-3 py-1.5">
                                                        <dt className="text-muted-foreground">{field.label}</dt>
                                                        <dd>{value}</dd>
                                                    </div>
                                                )
                                            );
                                        })}
                                    </dl>
                                )}
                            </li>
                        );
                    })}
                </ul>
            </div>
        );
    }
    if (mode === 'list' || mode === 'table') {
        const listStyle = 'space-y-1.5 [overflow-wrap:anywhere]';
        if (property.type === 'relation') {
            const links = data.entry.outgoing_relations.filter(
                (r) => r.property_id === property.id && r.target_article,
            );
            return links.length ? (
                <div>
                    {heading}
                    <ul className={listStyle}>
                        {links.map((r) => {
                            const title = r.target_article?.title || formats.unnamed;
                            return (
                                <li key={r.target_article_id}>
                                    {data.workspace ? (
                                        <a
                                            className="underline underline-offset-4"
                                            href={showArticle.url({
                                                workspace: data.workspace,
                                                article: r.target_article_id,
                                            })}
                                        >
                                            {title}
                                        </a>
                                    ) : (
                                        title
                                    )}
                                </li>
                            );
                        })}
                    </ul>
                </div>
            ) : (
                empty
            );
        }
        if (property.type === 'multi_select')
            return stored?.options?.length ? (
                <div>
                    {heading}
                    <ul className={listStyle}>
                        {stored.options.map((option) => (
                            <li key={option.id}>
                                <PropertyOptionBadge option={option} />
                            </li>
                        ))}
                    </ul>
                </div>
            ) : (
                empty
            );
        const rows = readRows(stored?.value_text);
        const { visible } = blockFields(property.configuration?.fields, element.fieldOrder, element.hiddenFields);
        if (!visible.length) return empty;
        const actions = repeaterActions(
            property.type,
            mode,
            editing && !!data.saveRows,
            { allowAddRows: element.allowAddRows, allowEditRows: element.allowEditRows },
            rows.length,
        );
        if (!rows.length && !actions.add) return empty;
        const content = rows.map((row) =>
            visible.map((field) => {
                const raw = fieldValue(field, row);
                const item =
                    field.type === 'catalog' &&
                    element.showIcons !== false &&
                    field.catalog?.items?.[String(raw ?? '')];
                return {
                    field,
                    item,
                    value: item ? <CatalogLabel item={item} /> : formats.formatField(field, raw, fieldUnit(field, row)),
                };
            }),
        );
        return (
            <div className="min-w-0 max-w-full">
                {heading}
                <PropertyRepeaterActions
                    key={`${data.entry.id}-${property.id}`}
                    entry={data.entry}
                    property={property}
                    properties={
                        actions.add || actions.edit ? bindCatalogs(data.properties, data.catalogs) : data.properties
                    }
                    onSave={data.saveRows}
                    rows={rows}
                    actions={actions}
                >
                    {(wrap) =>
                        !rows.length ? null : mode === 'list' ? (
                            <ul className="space-y-3 [overflow-wrap:anywhere]">
                                {content.map((cells, index) => {
                                    const [title, ...details] = cells.filter((cell) => cell.value);
                                    const subtitle = details.length > 0 && (
                                        <span className="block text-sm leading-snug text-muted-foreground">
                                            {details.map(({ field, value }, i) => (
                                                <span key={field.key}>
                                                    {i > 0 && <span aria-hidden="true"> · </span>}
                                                    {value}
                                                </span>
                                            ))}
                                        </span>
                                    );
                                    return wrap(
                                        // biome-ignore lint/suspicious/noArrayIndexKey: Repeater rows have no persistent ID.
                                        <li key={index}>
                                            {title?.item ? (
                                                <CatalogLabel item={title.item} listRow>
                                                    {subtitle}
                                                </CatalogLabel>
                                            ) : (
                                                <>
                                                    <span className="block font-medium leading-snug">
                                                        {title?.value ?? '—'}
                                                    </span>
                                                    {subtitle}
                                                </>
                                            )}
                                        </li>,
                                        index,
                                    );
                                })}
                            </ul>
                        ) : (
                            <div className="overflow-x-auto">
                                <table aria-label={property.name} className="w-full text-left text-sm">
                                    <thead
                                        className={element.showHeader === false ? 'sr-only' : 'text-muted-foreground'}
                                    >
                                        <tr>
                                            {visible.map((field) => (
                                                <th
                                                    key={field.key}
                                                    scope="col"
                                                    className="border-b border-neutral-300 px-2 py-2 font-medium dark:border-neutral-700"
                                                >
                                                    {field.label}
                                                </th>
                                            ))}
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-neutral-300 dark:divide-neutral-700">
                                        {content.map((cells, index) =>
                                            wrap(
                                                // biome-ignore lint/suspicious/noArrayIndexKey: Repeater rows have no persistent ID.
                                                <tr key={index}>
                                                    {cells.map(({ field, value }) => (
                                                        <td
                                                            key={field.key}
                                                            className="max-w-80 px-2 py-2 break-words tabular-nums"
                                                        >
                                                            {value || '—'}
                                                        </td>
                                                    ))}
                                                </tr>,
                                                index,
                                            ),
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        )
                    }
                </PropertyRepeaterActions>
            </div>
        );
    }
    const value = displayValue(data.entry, property, formats);
    const options = ['select', 'multi_select', 'status'].includes(property.type) ? stored?.options : undefined;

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

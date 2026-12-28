import { ListChecks, Minus, Plus, RotateCcw } from 'lucide-react';
import type { TElement } from 'platejs';
import { createContext, useContext, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { CatalogLabel } from '@/components/catalogs/CatalogPicker';
import { bindCatalogs, type Catalogs, catalogDisplayValue, catalogIds } from '@/components/catalogs/catalog';
import { AssignedTags } from '@/components/tags/TagSelector';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { displayValue } from '@/components/views/EntryPropertyList';
import type { SaveRows } from '@/components/views/table/cells/RepeaterEditor';
import { PropertyOptionBadge } from '@/components/views/table/PropertyOptionBadge';
import { safeWebUrl } from '@/components/views/table/propertyFormatting';
import { fieldUnit, fieldValue, readRows } from '@/components/views/table/repeater';
import type { CollectionEntry, CollectionProperty } from '@/components/views/table/types';
import { usePropertyFormatters } from '@/components/views/table/usePropertyFormatters';
import type { WorkspaceSummary } from '@/components/workspace/types';
import { show as showArticle } from '@/routes/articles';
import { ListProjectDialog } from './list-project-dialog';
import { calculateRows, operations, projectLines } from './property-calculation';
import { blockFields, propertyMode, repeaterActions } from './property-display';
import { PropertyRepeaterActions } from './property-repeater-actions';

export type PropertyBlockData = {
    shared?: boolean;
    showProperties?: boolean;
    sharedTags?: string[];
    entry: CollectionEntry;
    properties: CollectionProperty[];
    catalogs?: Catalogs;
    workspace?: string;
    projectSource?: { workspace: WorkspaceSummary; collectionId: number };
    saveRows?: SaveRows;
} | null;
export type TemplateProperty = Pick<CollectionProperty, 'id' | 'name' | 'type' | 'configuration'>;
export const PropertyBlockDataContext = createContext<
    PropertyBlockData | { template: true; properties: TemplateProperty[] }
>(null);

export function SharedPropertyList() {
    const data = useContext(PropertyBlockDataContext);
    if (!data || 'template' in data || !data.showProperties) return null;
    return (
        <div className="grid min-w-0 gap-4 text-sm [overflow-wrap:anywhere]">
            {data.properties.map((property) => (
                <PropertyBlockContent
                    key={property.id}
                    element={{
                        type: 'property_block',
                        children: [{ text: '' }],
                        propertyId: property.id,
                        showHeading: true,
                        display: property.type === 'repeater' ? 'list' : property.type === 'catalog' ? 'icon' : 'label',
                    }}
                />
            ))}
        </div>
    );
}

export function PropertyBlockContent({ element, editing = false }: { element: TElement; editing?: boolean }) {
    const { t: tEditor } = useTranslation('editor');

    const formats = usePropertyFormatters();
    const [target, setTarget] = useState<{ key: string; value: string } | null>(null);
    const [originalKey, showOriginal] = useState('');
    const [exporting, setExporting] = useState(false);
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
                {data.shared ? (
                    <div className={mode === 'list' ? 'grid justify-items-start gap-1' : 'flex flex-wrap gap-1'}>
                        {data.sharedTags?.map((tag) => (
                            <span key={tag} className="rounded-full bg-muted px-2 py-0.5 text-sm">
                                {tag}
                            </span>
                        ))}
                    </div>
                ) : (
                    <AssignedTags articleId={data.entry.id} readOnly vertical={mode === 'list'} />
                )}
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
        const field = visible.find((f) => f.key === element.calculationField && f.type === 'number');
        const operand = data.properties.find((p) => p.id === element.operandPropertyId && p.type === 'number');
        const base = Number(data.entry.property_values.find((v) => v.property_id === operand?.id)?.value_number ?? NaN);
        const operation = operations.find((op) => op === element.operation);
        const enabled = element.calculation === true;
        const scale = enabled && operation === 'scale';
        const targetKey = [data.entry.id, property.id, field?.key, operand?.id, base, operation].join(':');
        const input = target?.key === targetKey ? target.value : String(base);
        const desired = Number(input);
        const original = originalKey === targetKey && enabled && !scale;
        const calculated =
            !enabled || original
                ? rows
                : field && operand && operation
                  ? calculateRows(rows, field, operation, base, desired)
                  : null;
        const changed = calculated !== null && calculated !== rows && rows.length > 0;
        const source = data.projectSource;
        function setValue(value: string) {
            setTarget({ key: targetKey, value });
        }
        const actions = repeaterActions(
            property.type,
            mode,
            editing && !!data.saveRows && !changed,
            { allowAddRows: element.allowAddRows, allowEditRows: element.allowEditRows },
            rows.length,
        );
        if (!rows.length && !actions.add) return empty;
        const content = (calculated ?? rows).map((row) =>
            visible.map((field) => {
                const raw = fieldValue(field, row);
                const text = formats.formatField(field, raw, fieldUnit(field, row));
                const item =
                    field.type === 'catalog' &&
                    element.showIcons !== false &&
                    field.catalog?.items?.[String(raw ?? '')];
                return {
                    field,
                    item,
                    text,
                    value: item ? <CatalogLabel item={item} /> : text,
                };
            }),
        );
        const lines =
            source && element.allowProjectExport === true && calculated
                ? projectLines(content.map((cells) => cells.map((c) => c.text)))
                : [];
        return (
            <div className="min-w-0 max-w-full">
                {heading}
                {scale && field && operand && base > 0 && Number.isFinite(base) && (
                    <div className="mb-3 flex flex-wrap items-center gap-1">
                        <span className="mr-1 text-sm font-medium">{operand.name}</span>
                        <Button
                            type="button"
                            className="print:hidden"
                            size="icon-sm"
                            variant="ghost"
                            aria-label={tEditor('decreaseValue')}
                            disabled={desired <= 1}
                            onClick={() => setValue(String(desired - 1))}
                        >
                            <Minus />
                        </Button>
                        <Input
                            type="number"
                            step="any"
                            min="0"
                            aria-label={operand.name}
                            className="h-8 w-20 text-center"
                            value={input}
                            onChange={(event) => setValue(event.target.value)}
                            onKeyDown={(event) => event.stopPropagation()}
                        />
                        <Button
                            type="button"
                            className="print:hidden"
                            size="icon-sm"
                            variant="ghost"
                            aria-label={tEditor('increaseValue')}
                            onClick={() => setValue(String(desired + 1))}
                        >
                            <Plus />
                        </Button>
                        {desired !== base && (
                            <Button
                                type="button"
                                className="print:hidden"
                                size="icon-sm"
                                variant="ghost"
                                aria-label={tEditor('reset')}
                                title={tEditor('reset')}
                                onClick={() => setTarget(null)}
                            >
                                <RotateCcw />
                            </Button>
                        )}
                    </div>
                )}
                {enabled && !calculated && (
                    <p role="alert" className="mb-2 text-sm text-destructive">
                        {tEditor('calculationInvalid')}
                    </p>
                )}
                {enabled &&
                    !scale &&
                    calculated &&
                    (changed || original) &&
                    editing &&
                    (element.allowAddRows === true || element.allowEditRows === true) && (
                        <Button
                            type="button"
                            className="mb-1 print:hidden"
                            size="sm"
                            variant="ghost"
                            onClick={() => showOriginal(original ? '' : targetKey)}
                        >
                            {tEditor(original ? 'showResult' : 'showOriginal')}
                        </Button>
                    )}
                {changed && (
                    <p className="mb-2 text-xs text-muted-foreground print:hidden">{tEditor('calculatedPreview')}</p>
                )}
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
                {source && lines.length > 0 && (
                    <>
                        <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className="mt-2 text-muted-foreground print:hidden"
                            onClick={() => setExporting(true)}
                        >
                            <ListChecks />
                            {tEditor('exportProject')}
                        </Button>
                        {exporting && (
                            <ListProjectDialog
                                lines={lines}
                                workspace={source.workspace}
                                article={{
                                    id: data.entry.id,
                                    title: data.entry.title,
                                    workspace: source.workspace,
                                    collection_id: source.collectionId,
                                }}
                                pageTitle={data.entry.title || property.name}
                                close={() => setExporting(false)}
                            />
                        )}
                    </>
                )}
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

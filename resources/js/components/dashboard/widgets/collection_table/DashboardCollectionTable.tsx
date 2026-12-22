import { Link } from '@inertiajs/react';
import { useTable } from '@tanstack/react-table';
import { Check } from 'lucide-react';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { DataGrid, dataGridFeatures } from '@/components/reui/data-grid/data-grid';
import { DataGridTable } from '@/components/reui/data-grid/data-grid-table';
import ArticleIcon from '@/components/tree/ArticleIcon';
import { displayValue } from '@/components/views/EntryPropertyList';
import { PropertyOptionBadge } from '@/components/views/table/PropertyOptionBadge';
import type { CollectionEntry, CollectionProperty } from '@/components/views/table/types';
import { usePropertyFormatters } from '@/components/views/table/usePropertyFormatters';
import { show as articleShow } from '@/routes/articles';
import { show as articleIcon } from '@/routes/articles/icon';

export function DashboardCollectionTable({
    entries,
    properties,
    workspace,
}: {
    entries: CollectionEntry[];
    properties: CollectionProperty[];
    workspace: { slug: string };
}) {
    const formats = usePropertyFormatters();
    const { t: tView } = useTranslation('collections');

    const columns = useMemo(
        () => [
            {
                id: 'title',
                header: tView('name'),
                accessorFn: (entry: CollectionEntry) => entry.title,
                cell: ({ row }: { row: { original: CollectionEntry } }) => (
                    <Link
                        className="flex min-w-0 items-center gap-3 hover:underline"
                        href={articleShow({ workspace, article: row.original.id })}
                    >
                        <span className="flex size-9 shrink-0 items-center justify-center rounded-md bg-muted">
                            <ArticleIcon
                                article={row.original}
                                uploadUrl={articleIcon.url(
                                    { workspace, article: row.original.id },
                                    { query: { v: row.original.updated_at ?? '' } },
                                )}
                            />
                        </span>
                        <span className="truncate font-medium">{row.original.title || tView('unnamed')}</span>
                    </Link>
                ),
            },
            ...properties.map((property) => ({
                id: String(property.id),
                header: property.name,
                accessorFn: (entry: CollectionEntry) => displayValue(entry, property, formats),
                cell: ({ row }: { row: { original: CollectionEntry } }) => {
                    const entry = row.original;
                    if (property.type === 'boolean') {
                        const checked = entry.property_values.find(
                            (value) => value.property_id === property.id,
                        )?.value_boolean;
                        if (checked === true) {
                            return (
                                <span
                                    role="img"
                                    aria-label={tView('enabled')}
                                    className="inline-flex size-4 items-center justify-center rounded-full bg-green-600 text-white"
                                >
                                    <Check aria-hidden="true" className="size-3" strokeWidth={3} />
                                </span>
                            );
                        }
                        return (
                            <span className="text-muted-foreground">
                                <span aria-hidden="true">—</span>
                                <span className="sr-only">
                                    {checked === false ? tView('disabled') : tView('unset')}
                                </span>
                            </span>
                        );
                    }
                    if (property.type === 'select' || property.type === 'multi_select' || property.type === 'status') {
                        const options =
                            entry.property_values.find((value) => value.property_id === property.id)?.options ?? [];
                        return (
                            <span className="flex flex-wrap gap-1">
                                {options.map((option) => (
                                    <PropertyOptionBadge key={option.id} option={option} />
                                ))}
                            </span>
                        );
                    }
                    return <span className="text-sm">{displayValue(entry, property, formats)}</span>;
                },
            })),
        ],
        [properties, workspace, formats, tView],
    );
    const table = useTable({ features: dataGridFeatures, data: entries, columns });
    return (
        <DataGrid
            table={table}
            recordCount={entries.length}
            tableClassNames={{
                headerRow: '[&>th]:border-neutral-300 dark:[&>th]:border-border',
                bodyRow: '[&>td]:border-neutral-300 dark:[&>td]:border-border',
            }}
        >
            <DataGridTable />
        </DataGrid>
    );
}

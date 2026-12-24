import { Link } from '@inertiajs/react';
import { type Row, useTable } from '@tanstack/react-table';
import { ChevronRight, SquareArrowOutUpRight } from 'lucide-react';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { DataGrid, type DataGridFeatures, dataGridFeatures } from '@/components/reui/data-grid/data-grid';
import { DataGridTable } from '@/components/reui/data-grid/data-grid-table';
import ArticleIcon from '@/components/tree/ArticleIcon';
import { Button, buttonVariants } from '@/components/ui/button';
import { show as showArticle } from '@/routes/articles';
import { show as showIcon } from '@/routes/articles/icon';
import { EntryPropertyList } from './EntryPropertyList';
import type { CollectionEntry, CollectionProperty } from './table/types';

interface Props {
    entries: CollectionEntry[];
    properties: CollectionProperty[];
    workspace: { slug: string };
}

export function CollectionListView({ entries, properties, workspace }: Props) {
    const { t } = useTranslation('collections');
    const columns = useMemo(
        () => [
            {
                id: 'entry',
                header: t('name'),
                meta: {
                    cellClassName: 'p-0',
                    expandedContent: (entry: object) => (
                        <div className="bg-muted/30">
                            <EntryPropertyList
                                entry={entry as CollectionEntry}
                                properties={properties}
                                layout="details"
                            />
                            <p className="hidden px-3 py-3 text-sm text-muted-foreground peer-empty:block">
                                {t('empty')}
                            </p>
                        </div>
                    ),
                },
                cell: ({ row }: { row: Row<DataGridFeatures, CollectionEntry> }) => {
                    const entry = row.original;
                    const title = entry.title || t('unnamed');
                    const expanded = row.getIsExpanded();
                    const icon = (
                        <ArticleIcon
                            article={entry}
                            uploadUrl={showIcon.url({ workspace, article: entry })}
                            loading="lazy"
                        />
                    );
                    const href = showArticle.url({ workspace, article: entry });
                    if (!properties.length)
                        return (
                            <Link
                                href={href}
                                className="flex min-h-12 items-center gap-2 px-3 font-medium [overflow-wrap:anywhere] hover:underline"
                            >
                                {icon}
                                {title}
                            </Link>
                        );
                    return (
                        <>
                            <div className="flex items-center gap-1">
                                <Button
                                    variant="ghost"
                                    className="h-auto min-h-12 min-w-0 flex-1 justify-start gap-2 py-2 text-left whitespace-normal"
                                    aria-expanded={expanded}
                                    onClick={() => row.toggleExpanded()}
                                >
                                    <ChevronRight aria-hidden="true" className={expanded ? 'rotate-90' : undefined} />
                                    {icon}
                                    <span className="min-w-0 [overflow-wrap:anywhere]">{title}</span>
                                </Button>
                                <Link
                                    href={href}
                                    className={buttonVariants({
                                        variant: 'ghost',
                                        size: 'icon',
                                        className: 'size-11 text-muted-foreground',
                                    })}
                                >
                                    <SquareArrowOutUpRight aria-hidden="true" />
                                    <span className="sr-only">
                                        {t('open')} {title}
                                    </span>
                                </Link>
                            </div>
                            {!expanded && <EntryPropertyList entry={entry} properties={properties} layout="preview" />}
                        </>
                    );
                },
            },
        ],
        [properties, workspace, t],
    );
    const table = useTable({
        features: dataGridFeatures,
        data: entries,
        columns,
        getRowId: (entry) => String(entry.id),
        getRowCanExpand: () => properties.length > 0,
        manualPagination: true,
        autoResetExpanded: false,
    });
    return (
        <div className="@container border-y border-border [&_td]:border-border">
            <DataGrid table={table} recordCount={entries.length} tableLayout={{ width: 'fixed' }}>
                <DataGridTable renderHeader={false} />
            </DataGrid>
        </div>
    );
}

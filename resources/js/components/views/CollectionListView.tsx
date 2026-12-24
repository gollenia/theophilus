import { Link } from '@inertiajs/react';
import { type Row, useTable } from '@tanstack/react-table';
import { ChevronRight, SquareArrowOutUpRight } from 'lucide-react';
import { useLayoutEffect, useMemo, useRef, useState } from 'react';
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
    columns: CollectionProperty[];
    titleColumnName?: string;
    workspace: { slug: string };
}

export function CollectionListView({ entries, properties, columns: selected, titleColumnName, workspace }: Props) {
    const { t } = useTranslation('collections');
    const container = useRef<HTMLDivElement>(null);
    const [width, setWidth] = useState(0);
    useLayoutEffect(() => {
        const node = container.current;
        if (!node) return;
        const measure = () => setWidth(node.clientWidth);
        measure();
        const observer = new ResizeObserver(measure);
        observer.observe(node);
        return () => observer.disconnect();
    }, []);

    // Size against the content pane, which can be narrow even on a desktop.
    const compact = width < 640;
    const actionWidth = 48;
    const available = width - actionWidth;
    const propertyWidth = Math.max(
        120,
        Math.floor((available - Math.max(220, available * 0.36)) / Math.max(1, selected.length)),
    );
    const titleWidth = compact ? Math.max(1, available) : Math.max(220, available - propertyWidth * selected.length);
    const columns = useMemo(
        () => [
            {
                id: 'entry',
                size: titleWidth,
                header: titleColumnName ?? t('name'),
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
                    const titleText = <span className="min-w-0 truncate">{title}</span>;
                    if (!row.getCanExpand())
                        return <span className="flex h-12 items-center px-3 font-medium">{titleText}</span>;
                    return (
                        <Button
                            variant="ghost"
                            className="h-12 w-full min-w-0 justify-start gap-2 text-left text-foreground transition-[background-color]"
                            aria-expanded={row.getIsExpanded()}
                            onClick={() => row.toggleExpanded()}
                        >
                            <ChevronRight
                                aria-hidden="true"
                                className={row.getIsExpanded() ? 'rotate-90' : undefined}
                            />
                            {!compact && (
                                <ArticleIcon
                                    article={entry}
                                    uploadUrl={showIcon.url({ workspace, article: entry })}
                                    loading="lazy"
                                />
                            )}
                            {titleText}
                        </Button>
                    );
                },
            },
            ...(compact
                ? []
                : selected.map((property) => ({
                      id: `property-${property.id}`,
                      header: property.name,
                      size: propertyWidth,
                      meta: { headerClassName: 'truncate', cellClassName: 'overflow-hidden tabular-nums' },
                      cell: ({ row }: { row: Row<DataGridFeatures, CollectionEntry> }) => (
                          <EntryPropertyList
                              entry={row.original}
                              properties={[property]}
                              showLabels={false}
                              layout="column"
                          />
                      ),
                  }))),
            {
                id: 'open',
                size: actionWidth,
                header: () => <span className="sr-only">{t('open')}</span>,
                meta: { cellClassName: 'p-0 text-center' },
                cell: ({ row }: { row: Row<DataGridFeatures, CollectionEntry> }) => (
                    <Link
                        href={showArticle.url({ workspace, article: row.original })}
                        className={buttonVariants({
                            variant: 'ghost',
                            size: 'icon',
                            className: 'size-11 text-muted-foreground',
                        })}
                    >
                        <SquareArrowOutUpRight aria-hidden="true" />
                        <span className="sr-only">
                            {t('open')} {row.original.title || t('unnamed')}
                        </span>
                    </Link>
                ),
            },
        ],
        [properties, selected, titleColumnName, compact, titleWidth, propertyWidth, workspace, t],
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
        <div
            ref={container}
            className="@container min-w-0 overflow-x-auto rounded-lg border border-border [&_td]:border-border [&_th]:border-border [&_th]:text-muted-foreground"
        >
            <DataGrid table={table} recordCount={entries.length} tableLayout={{ width: 'fixed' }}>
                <DataGridTable renderHeader={!compact} />
            </DataGrid>
        </div>
    );
}

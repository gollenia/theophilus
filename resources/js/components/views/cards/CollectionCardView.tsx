import { Link } from '@inertiajs/react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { CoverFocalImage } from '@/components/article/CoverFocalImage';

import ArticleIcon from '@/components/tree/ArticleIcon';
import { Card, CardContent } from '@/components/ui/card';
import { show as showArticle } from '@/routes/articles';
import { show as showCoverImage } from '@/routes/articles/cover-image';
import { show as showIcon } from '@/routes/articles/icon';
import { CollectionFilterPopover } from '../CollectionFilterPopover';
import { CollectionListView } from '../CollectionListView';
import { EntryPropertyList } from '../EntryPropertyList';
import { filterEntriesByTitle } from '../filterCollectionTitles';
import { SortRulesPopover } from '../table/SortRulesPopover';
import type { CollectionEntry, CollectionProperty, SortRule } from '../table/types';
import { useCollectionFilters, useFilteredEntries } from '../useCollectionFilters';
import { ViewToolbarSlot } from '../ViewToolbarSlot';
import { CardPropertySelector } from './CardPropertySelector';
import { cardSortableTypes, sortCardEntries } from './sortCardEntries';

interface Props {
    layout: 'cards' | 'list';
    toolbarTarget: HTMLElement | null;
    searchQuery: string;
    workspace: { slug: string; role?: string | null };
    collection: { id: number };
    titleColumnName?: string;
    entries: CollectionEntry[];
    properties: CollectionProperty[];
}

export function CollectionCardView({
    layout,
    toolbarTarget,
    searchQuery,
    workspace,
    collection,
    titleColumnName,
    entries,
    properties,
}: Props) {
    const { t: tView } = useTranslation('collections');

    const prefix = layout === 'list' ? 'collection-list' : 'collection-card';
    const [filters, setFilters] = useCollectionFilters(
        `collection-filters:${workspace.slug}:${collection.id}:${layout}`,
    );
    const storageKey = `${prefix}-hidden-properties:${workspace.slug}:${collection.id}`;
    const [hiddenIds, setHiddenIds] = useState<number[]>(() => {
        try {
            const stored: unknown = JSON.parse(window.localStorage.getItem(storageKey) ?? '[]');
            return Array.isArray(stored) ? stored.filter((id): id is number => Number.isSafeInteger(id) && id > 0) : [];
        } catch {
            return [];
        }
    });
    function updateHiddenIds(ids: number[]) {
        setHiddenIds(ids);
        try {
            window.localStorage.setItem(storageKey, JSON.stringify(ids));
        } catch {
            /* The current selection remains available for this visit. */
        }
    }
    const coverStorageKey = `${prefix}-show-cover:${workspace.slug}:${collection.id}`;
    const [showCover, setShowCover] = useState(() => {
        try {
            return window.localStorage.getItem(coverStorageKey) !== 'false';
        } catch {
            return true;
        }
    });
    function updateShowCover(show: boolean) {
        setShowCover(show);
        try {
            window.localStorage.setItem(coverStorageKey, String(show));
        } catch {
            /* The current selection remains available for this visit. */
        }
    }
    const sortStorageKey = `${prefix}-sorts:${workspace.slug}:${collection.id}`;
    const [sorts, setSorts] = useState<SortRule[]>(() => {
        try {
            const stored: unknown = JSON.parse(window.localStorage.getItem(sortStorageKey) ?? '[]');
            return Array.isArray(stored)
                ? stored.filter(
                      (rule): rule is SortRule =>
                          rule &&
                          Number.isSafeInteger(rule.property_id) &&
                          (rule.direction === 'asc' || rule.direction === 'desc'),
                  )
                : [];
        } catch {
            return [];
        }
    });
    const sortableProperties = properties.filter((property) => cardSortableTypes.includes(property.type));
    const activeSorts = sorts.filter((rule) => sortableProperties.some((property) => property.id === rule.property_id));
    function updateSorts(next: SortRule[]) {
        setSorts(next);
        try {
            window.localStorage.setItem(sortStorageKey, JSON.stringify(next));
        } catch {
            /* The current selection remains available for this visit. */
        }
    }
    const sortedEntries = sortCardEntries(
        filterEntriesByTitle(useFilteredEntries(entries, properties, filters), searchQuery, tView('unnamed')),
        sortableProperties,
        activeSorts,
    );
    const visibleProperties = properties.filter((property) => !hiddenIds.includes(property.id));
    return (
        <div className="space-y-4">
            <ViewToolbarSlot target={toolbarTarget}>
                <SortRulesPopover properties={sortableProperties} sorts={activeSorts} onChange={updateSorts} />
                <CardPropertySelector
                    properties={properties}
                    hiddenIds={hiddenIds}
                    showCover={showCover}
                    onChange={updateHiddenIds}
                    heading={layout === 'list' ? tView('list') : undefined}
                    onCoverChange={layout === 'cards' ? updateShowCover : undefined}
                />
                <CollectionFilterPopover
                    entries={entries}
                    titleColumnName={titleColumnName}
                    properties={properties}
                    filters={filters}
                    onChange={setFilters}
                />
            </ViewToolbarSlot>
            {sortedEntries.length === 0 ? (
                <p className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">
                    {entries.length === 0 ? tView('noEntries') : tView('noMatches')}
                </p>
            ) : layout === 'list' ? (
                <CollectionListView
                    titleColumnName={titleColumnName}
                    entries={sortedEntries}
                    workspace={workspace}
                    properties={properties}
                    columns={visibleProperties}
                />
            ) : (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
                    {sortedEntries.map((entry) => (
                        <Link
                            key={entry.id}
                            href={showArticle.url({ workspace, article: entry })}
                            className="min-w-0 rounded-xl focus-visible:outline-2 focus-visible:outline-ring"
                        >
                            <Card className="h-full w-full overflow-clip p-0 transition-colors hover:bg-accent/40">
                                <CardContent className="flex h-full flex-col gap-5 p-0">
                                    {showCover && entry.cover_image_path && (
                                        <div className="relative h-48 w-full shrink-0 overflow-clip">
                                            <CoverFocalImage
                                                className="h-full w-full object-cover"
                                                focusX={entry.cover_focus_x}
                                                focusY={entry.cover_focus_y}
                                                src={showCoverImage.url(
                                                    { workspace, article: entry },
                                                    { query: { size: 'card', v: entry.updated_at ?? '' } },
                                                )}
                                                alt=""
                                                loading="lazy"
                                            />
                                        </div>
                                    )}
                                    <div
                                        className={`flex flex-col items-center gap-4 p-6 ${showCover && entry.cover_image_path ? 'pt-0' : ''}`}
                                    >
                                        <div className="flex w-full min-w-0 items-center gap-2">
                                            <ArticleIcon
                                                article={entry}
                                                uploadUrl={showIcon.url({ workspace, article: entry })}
                                            />
                                            <h2 className="min-w-0 truncate text-lg font-semibold">
                                                {entry.title || tView('unnamed')}
                                            </h2>
                                        </div>
                                        <EntryPropertyList entry={entry} properties={visibleProperties} />
                                    </div>
                                </CardContent>
                            </Card>
                        </Link>
                    ))}
                </div>
            )}
        </div>
    );
}

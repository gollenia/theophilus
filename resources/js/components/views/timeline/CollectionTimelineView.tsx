import { Link, router } from '@inertiajs/react';
import { ArrowDownUp } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import ArticleIcon from '@/components/tree/ArticleIcon';
import {
    Timeline,
    TimelineDate,
    TimelineHeader,
    TimelineIndicator,
    TimelineItem,
    TimelineSeparator,
    TimelineTitle,
} from '@/components/ui/timeline';
import { usePropertyFormatters } from '@/components/views/table/usePropertyFormatters';
import { show as showArticle } from '@/routes/articles';
import { show as showIcon } from '@/routes/articles/icon';
import { configure } from '@/routes/collections/timeline';
import { CardPropertySelector } from '../cards/CardPropertySelector';
import { EntryPropertyList } from '../EntryPropertyList';
import { PropertyChoicePopover } from '../PropertyChoicePopover';
import { jsonRequest } from '../table/propertyValueApi';
import type { CollectionEntry, CollectionProperty } from '../table/types';
import { ViewToolbarSlot } from '../ViewToolbarSlot';
import { orderTimelineEntries } from './timelineEntries';

type Props = {
    toolbarTarget: HTMLElement | null;
    workspace: { slug: string; role?: string | null };
    collection: { id: number };
    entries: CollectionEntry[];
    properties: CollectionProperty[];
    timeline: { settings: { property_id?: number } | null } | null;
};

export function CollectionTimelineView({ toolbarTarget, workspace, collection, entries, properties, timeline }: Props) {
    const formats = usePropertyFormatters();
    const { t: tView } = useTranslation('collections');

    const canEdit = workspace.role === 'owner' || workspace.role === 'editor';
    const sortableProperties = properties.filter((property) => property.type === 'date' || property.type === 'number');
    const property = sortableProperties.find((item) => item.id === timeline?.settings?.property_id);
    const storageKey = `collection-timeline-hidden-properties:${workspace.slug}:${collection.id}`;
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
            /* Keep the selection for this visit. */
        }
    }
    const visibleProperties = properties.filter((item) => !hiddenIds.includes(item.id));
    const [pending, setPending] = useState(false);
    const [error, setError] = useState('');
    async function configureProperty(id: string) {
        setPending(true);
        setError('');
        try {
            await jsonRequest(configure.url({ workspace, collection }), { property_id: Number(id) });
            router.reload({ only: ['timelineView'], onFinish: () => setPending(false) });
        } catch {
            setError(tView('timelineFailed'));
            setPending(false);
        }
    }
    const ordered = property ? orderTimelineEntries(entries, property) : null;
    return (
        <div className="space-y-5">
            <ViewToolbarSlot target={toolbarTarget}>
                {canEdit && (
                    <PropertyChoicePopover
                        icon={ArrowDownUp}
                        label={tView('sortBy')}
                        placeholder={tView('chooseDateNumber')}
                        emptyMessage={tView('noTimelineProperty')}
                        properties={sortableProperties}
                        selectedId={property?.id}
                        pending={pending}
                        onChange={(id) => void configureProperty(id)}
                    />
                )}
                <CardPropertySelector
                    heading={tView('timelineOptions')}
                    properties={properties}
                    hiddenIds={hiddenIds}
                    onChange={updateHiddenIds}
                />
            </ViewToolbarSlot>
            {error && (
                <p role="alert" className="text-sm text-destructive">
                    {error}
                </p>
            )}
            {!property ? (
                <p className="rounded-lg border border-dashed p-6 text-sm text-muted-foreground">
                    {sortableProperties.length ? tView('timelineSetup') : tView('timelineMissing')}
                </p>
            ) : (
                <>
                    {ordered?.dated.length ? (
                        <Timeline defaultValue={0} className="max-w-3xl">
                            {ordered.dated.map(({ entry, value }, index) => (
                                <TimelineItem key={entry.id} step={index + 1}>
                                    <TimelineIndicator className="border-primary bg-background" />
                                    <TimelineSeparator />
                                    <TimelineHeader>
                                        <TimelineDate dateTime={property.type === 'date' ? String(value) : undefined}>
                                            {property.type === 'date'
                                                ? formats.formatDate(String(value))
                                                : formats.formatNumber(
                                                      value,
                                                      property.configuration?.decimal_places ?? 0,
                                                      property.configuration?.unit,
                                                  )}
                                        </TimelineDate>
                                        <TimelineTitle>
                                            <Link
                                                className="flex w-fit items-center gap-2 rounded-sm hover:underline focus-visible:outline-2 focus-visible:outline-ring"
                                                href={showArticle.url({ workspace, article: entry })}
                                            >
                                                <ArticleIcon
                                                    article={entry}
                                                    uploadUrl={showIcon.url({ workspace, article: entry })}
                                                />
                                                {entry.title || tView('unnamed')}
                                            </Link>
                                        </TimelineTitle>
                                    </TimelineHeader>
                                    <EntryPropertyList
                                        entry={entry}
                                        properties={visibleProperties}
                                        showLabels={false}
                                        className="mt-2 flex max-w-sm flex-wrap items-center gap-2"
                                    />
                                </TimelineItem>
                            ))}
                        </Timeline>
                    ) : (
                        <p className="text-sm text-muted-foreground">{tView('noValue', { name: property.name })}</p>
                    )}
                    {!!ordered?.missing.length && (
                        <section className="max-w-3xl space-y-2 border-t pt-4">
                            <h3 className="text-sm font-medium text-muted-foreground">
                                {tView('noValues', { count: ordered.missing.length })}
                            </h3>
                            <ul className="space-y-2">
                                {ordered.missing.map((entry) => (
                                    <li key={entry.id}>
                                        <Link
                                            className="flex w-fit items-center gap-2 rounded-sm text-sm hover:underline focus-visible:outline-2 focus-visible:outline-ring"
                                            href={showArticle.url({ workspace, article: entry })}
                                        >
                                            <ArticleIcon
                                                article={entry}
                                                uploadUrl={showIcon.url({ workspace, article: entry })}
                                            />
                                            {entry.title || tView('unnamed')}
                                        </Link>
                                        <EntryPropertyList
                                            entry={entry}
                                            properties={visibleProperties}
                                            showLabels={false}
                                            className="mt-2 flex max-w-sm flex-wrap items-center gap-2"
                                        />
                                    </li>
                                ))}
                            </ul>
                        </section>
                    )}
                </>
            )}
        </div>
    );
}

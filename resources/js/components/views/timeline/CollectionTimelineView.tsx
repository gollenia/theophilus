import { Link, router } from '@inertiajs/react';
import { ArrowDownUp } from 'lucide-react';
import { useState } from 'react';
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
import { show as showArticle } from '@/routes/articles';
import { show as showIcon } from '@/routes/articles/icon';
import { configure } from '@/routes/collections/timeline';
import { CardPropertySelector } from '../cards/CardPropertySelector';
import { EntryPropertyList } from '../EntryPropertyList';
import { PropertyChoicePopover } from '../PropertyChoicePopover';
import { formatDate, formatNumber } from '../table/propertyFormatting';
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
            setError('Die Timeline-Einstellung konnte nicht gespeichert werden.');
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
                        label="Sortieren nach"
                        placeholder="Datum oder Zahl auswählen"
                        emptyMessage="Keine Datums- oder Zahlen-Property vorhanden."
                        properties={sortableProperties}
                        selectedId={property?.id}
                        pending={pending}
                        onChange={(id) => void configureProperty(id)}
                    />
                )}
                <CardPropertySelector
                    heading="Timeline anpassen"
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
                    {sortableProperties.length
                        ? 'Wähle eine Datums- oder Zahlen-Property für die Timeline.'
                        : 'Für die Timeline wird eine Datums- oder Zahlen-Property benötigt. Erstelle sie in der Tabellenansicht.'}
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
                                                ? formatDate(String(value))
                                                : formatNumber(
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
                                                {entry.title || 'Unbenannt'}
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
                        <p className="text-sm text-muted-foreground">
                            Keine Einträge mit einem Wert für „{property.name}“ vorhanden.
                        </p>
                    )}
                    {!!ordered?.missing.length && (
                        <section className="max-w-3xl space-y-2 border-t pt-4">
                            <h3 className="text-sm font-medium text-muted-foreground">
                                Ohne Wert · {ordered.missing.length}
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
                                            {entry.title || 'Unbenannt'}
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

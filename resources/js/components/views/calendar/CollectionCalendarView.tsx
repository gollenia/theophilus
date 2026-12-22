import { Link, router } from '@inertiajs/react';
import { CalendarDays } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { CalendarNavigation } from '@/components/calendar/CalendarNavigation';
import { useCalendarLocalization } from '@/components/calendar/useCalendarLocalization';
import { EventCalendar } from '@/components/reui/event-calendar/event-calendar';
import { EventCalendarContent } from '@/components/reui/event-calendar/event-calendar-content';
import ArticleIcon from '@/components/tree/ArticleIcon';
import { show as showArticle } from '@/routes/articles';
import { show as showIcon } from '@/routes/articles/icon';
import { configure } from '@/routes/collections/calendar';
import { PropertyChoicePopover } from '../PropertyChoicePopover';
import { jsonRequest } from '../table/propertyValueApi';
import type { CollectionEntry, CollectionProperty } from '../table/types';
import { ViewToolbarSlot } from '../ViewToolbarSlot';
import { getCalendarEntries } from './calendarEntries';

type Props = {
    toolbarTarget: HTMLElement | null;
    workspace: { slug: string; role?: string | null };
    collection: { id: number };
    entries: CollectionEntry[];
    properties: CollectionProperty[];
    calendarView: { settings: { property_id?: number } | null } | null;
};

export default function CollectionCalendarView({
    toolbarTarget,
    workspace,
    collection,
    entries,
    properties,
    calendarView,
}: Props) {
    const { t: tView } = useTranslation('collections');

    const { locale, i18n } = useCalendarLocalization();
    const canEdit = workspace.role === 'owner' || workspace.role === 'editor';
    const dateProperties = properties.filter((property) => property.type === 'date');
    const property = dateProperties.find((item) => item.id === calendarView?.settings?.property_id);
    const [pending, setPending] = useState(false);
    const [error, setError] = useState('');
    const { events, missing } = useMemo(
        () => getCalendarEntries(entries, property?.id, tView('unnamed')),
        [entries, property?.id, tView],
    );

    async function configureProperty(id: string) {
        setPending(true);
        setError('');
        try {
            await jsonRequest(configure.url({ workspace, collection }), { property_id: Number(id) });
            router.reload({ only: ['calendarView'], onFinish: () => setPending(false) });
        } catch {
            setError(tView('calendarFailed'));
            setPending(false);
        }
    }

    return (
        <div className="space-y-5">
            {canEdit && (
                <ViewToolbarSlot target={toolbarTarget}>
                    <PropertyChoicePopover
                        icon={CalendarDays}
                        label={tView('dateFrom')}
                        placeholder={tView('chooseDateProperty')}
                        emptyMessage={tView('noDateProperty')}
                        properties={dateProperties}
                        selectedId={property?.id}
                        pending={pending}
                        onChange={(id) => void configureProperty(id)}
                    />
                </ViewToolbarSlot>
            )}
            {error && (
                <p role="alert" className="text-sm text-destructive">
                    {error}
                </p>
            )}
            {!property ? (
                <p className="rounded-lg border border-dashed p-6 text-sm text-muted-foreground">
                    {dateProperties.length
                        ? canEdit
                            ? tView('calendarSetup')
                            : tView('calendarEmpty')
                        : tView('calendarMissing')}
                </p>
            ) : (
                <>
                    <EventCalendar
                        className="h-[min(75vh,900px)] min-h-[500px]"
                        defaultView="month"
                        views={['month', 'week', 'day', 'agenda']}
                        locale={locale}
                        weekStartsOn={1}
                        i18n={i18n}
                        events={events}
                        interactions={{ drag: false, resize: false, selectSlot: false }}
                        onEventClick={(occurrence) =>
                            router.visit(showArticle.url({ workspace, article: { id: Number(occurrence.event.id) } }))
                        }
                    >
                        <CalendarNavigation />
                        <EventCalendarContent />
                    </EventCalendar>
                    {missing.length > 0 && (
                        <section className="space-y-2 border-t border-neutral-300 pt-4 dark:border-neutral-700">
                            <h3 className="text-sm font-medium text-muted-foreground">
                                {tView('noDates', { count: missing.length })}
                            </h3>
                            <ul className="space-y-2">
                                {missing.map((entry) => (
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

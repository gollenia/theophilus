import { Link, router } from '@inertiajs/react';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import ArticleIcon from '@/components/tree/ArticleIcon';
import { historicalYearDate, parseHistoricalDate } from '@/components/views/table/historicalDate';
import { jsonRequest } from '@/components/views/table/propertyValueApi';
import type { CollectionEntry, CollectionProperty } from '@/components/views/table/types';
import { usePropertyFormatters } from '@/components/views/table/usePropertyFormatters';
import { ViewToolbarSlot } from '@/components/views/ViewToolbarSlot';
import { show as showArticle } from '@/routes/articles';
import { show as showIcon } from '@/routes/articles/icon';
import { configure } from '@/routes/collections/gantt';
import { GanttSettings } from './GanttSettings';
import { GanttTimeline } from './GanttTimeline';
import { getGanttEntries } from './ganttEntries';
import type { GanttSettings as Settings } from './ganttRange';

type Props = {
    toolbarTarget: HTMLElement | null;
    workspace: { slug: string; role?: string | null };
    collection: { id: number };
    entries: CollectionEntry[];
    properties: CollectionProperty[];
    ganttView: { settings: Settings | null } | null;
};

export default function CollectionGanttView({
    toolbarTarget,
    workspace,
    collection,
    entries,
    properties,
    ganttView,
}: Props) {
    const formats = usePropertyFormatters();
    const { t: tView } = useTranslation('collections');

    const canEdit = workspace.role === 'owner' || workspace.role === 'editor';
    const dateProperties = properties.filter(
        (property) => property.type === 'date' || property.type === 'historical_date',
    );
    const startProperty = dateProperties.find((property) => property.id === ganttView?.settings?.start_property_id);
    const endProperty =
        dateProperties.find((property) => property.id === ganttView?.settings?.end_property_id) ??
        (startProperty?.type === 'historical_date' && !ganttView?.settings?.end_property_id
            ? startProperty
            : undefined);
    const [pending, setPending] = useState(false);
    const [error, setError] = useState('');
    const result = useMemo(
        () =>
            startProperty && endProperty
                ? getGanttEntries(
                      entries,
                      startProperty.id,
                      endProperty.id,
                      (value) => {
                          const date = parseHistoricalDate(value);
                          return date ? historicalYearDate(date) : null;
                      },
                      formats.formatHistoricalDate,
                      formats.unnamed,
                  )
                : null,
        [entries, startProperty, endProperty, formats],
    );

    async function configureSettings(settings: Settings) {
        setPending(true);
        setError('');
        try {
            await jsonRequest(configure.url({ workspace, collection }), settings);
            router.reload({ only: ['ganttView'], onFinish: () => setPending(false) });
        } catch {
            setError(tView('ganttFailed'));
            setPending(false);
        }
    }

    return (
        <div className="space-y-5">
            {canEdit && (
                <ViewToolbarSlot target={toolbarTarget}>
                    <GanttSettings
                        settings={ganttView?.settings ?? {}}
                        properties={dateProperties}
                        pending={pending}
                        onSave={(settings) => void configureSettings(settings)}
                    />
                </ViewToolbarSlot>
            )}
            {error && (
                <p role="alert" className="text-sm text-destructive">
                    {error}
                </p>
            )}
            {!result ? (
                <p className="rounded-lg border border-dashed p-6 text-sm text-muted-foreground">
                    {dateProperties.length === 0
                        ? tView('ganttMissing')
                        : canEdit
                          ? tView('ganttSetup')
                          : tView('ganttEmpty')}
                </p>
            ) : (
                <>
                    {result.tasks.length ? (
                        <GanttTimeline
                            tasks={result.tasks}
                            settings={ganttView?.settings ?? {}}
                            historical={
                                startProperty?.type === 'historical_date' || endProperty?.type === 'historical_date'
                            }
                        />
                    ) : (
                        <p className="text-sm text-muted-foreground">{tView('noValidDates')}</p>
                    )}
                    {entries.length > 0 && (
                        <section className="space-y-2 border-t pt-4">
                            <h3 className="text-sm font-medium text-muted-foreground">{tView('entries')}</h3>
                            <ul className="space-y-2">
                                {entries.map((entry) => (
                                    <li key={entry.id} className="flex items-center gap-2">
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
                                        {result.missing.includes(entry) && (
                                            <span className="text-xs text-muted-foreground">
                                                {tView('invalidRange')}
                                            </span>
                                        )}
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
